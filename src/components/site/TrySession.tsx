import { ArrowCounterClockwise, Check, Copy, Keyboard, Play } from "@phosphor-icons/react"
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { flushSync } from "react-dom"
import {
  COLS,
  INITIAL,
  OPENING_STEPS,
  ROWS,
  connect,
  cursorOf,
  grid,
  inputs,
  replay,
  screenId,
  shown,
  stepsFor,
  submit,
  workflowJson,
  type Aid,
  type AppState,
  type Cell,
  type Color,
  type Step,
  type Values,
} from "@/lib/sample-session"
import { LogoMark } from "./Logo"

const WORKERS = 25
const HOST = "sampleapp:petstore:3270"
const PF_KEYS = Array.from({ length: 12 }, (_, i) => i + 1)

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** Same-document View Transition where the browser has one; a plain state
 *  change everywhere else, and always under reduced motion. */
function transition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (!doc.startViewTransition || reducedMotion()) return update()
  doc.startViewTransition(() => flushSync(update))
}

/* --- Rendering the grid --------------------------------------------------- */

/** One row as runs of same-colour text, so a row is a single line of
 *  monospaced spans and every cell lands on its column. */
function Row({ cells }: { cells: Cell[] }) {
  const runs: { color: Color; text: string }[] = []
  for (const cell of cells) {
    // Input cells are drawn by the <input> laid over them.
    const ch = cell.input ? " " : cell.ch
    const last = runs[runs.length - 1]
    if (last && (last.color === cell.color || !ch.trim())) last.text += ch
    else runs.push({ color: cell.color, text: ch })
  }
  return (
    <div className="scr-row">
      {runs.map((run, index) => (
        // The banner's date can differ from the prerendered one; see `hydrated`.
        <span key={index} className={`c-${run.color}`} suppressHydrationWarning>
          {run.text}
        </span>
      ))}
    </div>
  )
}

/* --- JSON with the site's code colours ---------------------------------- */

function Json({ value }: { value: unknown }) {
  // Indent-1 output with its newlines folded gives `{ "Row": 5, "Column": 21 }`;
  // a newline inside a value is already escaped, so the fold cannot touch one.
  const text = JSON.stringify(value, null, 1).replace(/\n\s*/g, " ")
  const tokens = text.match(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?|\s+|./g) ?? []
  return (
    <>
      {tokens.map((token, index) => {
        const cls = token.startsWith('"')
          ? tokens[index + 1] === ":" ? "k" : "s"
          : /^-?\d/.test(token) ? "n" : /^\s+$/.test(token) ? undefined : "p"
        return cls ? <span key={index} className={cls}>{token}</span> : token
      })}
    </>
  )
}

/* --- The replay: 25 workers on canvas ----------------------------------- */

interface Worker {
  times: number[] // ms from start at which each frame lands
  done: number
}

function schedule(frameCount: number): Worker[] {
  return Array.from({ length: WORKERS }, (_, index) => {
    // Ramp-up, then a connect, then the lab workflow's EveryStepDelay (0.1–0.3 s).
    let t = index * 70 + 260 + Math.random() * 340
    const times = [t]
    for (let step = 1; step < frameCount; step++) {
      t += 100 + Math.random() * 200
      times.push(t)
    }
    return { times, done: t }
  })
}

const COLORS: Color[] = ["blue", "red", "pink", "green", "turquoise", "yellow", "white"]

function readPalette(node: HTMLElement) {
  const style = getComputedStyle(node)
  const palette = Object.fromEntries(COLORS.map((c) => [c, style.getPropertyValue(`--t-${c}`).trim()]))
  return { ...palette, line: style.getPropertyValue("--line-strong").trim() } as Record<Color | "line", string>
}

function draw(canvas: HTMLCanvasElement, cells: Cell[][], palette: ReturnType<typeof readPalette>) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  const sx = canvas.width / COLS
  const sy = canvas.height / ROWS
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.underscore) {
        ctx.fillStyle = palette.line
        ctx.fillRect(c * sx, (r + 1) * sy - Math.max(1, sy * 0.18), sx, Math.max(1, sy * 0.18))
      }
      if (cell.ch === " ") return
      ctx.fillStyle = palette[cell.color]
      ctx.fillRect(c * sx, r * sy + sy * 0.2, sx * 0.82, sy * 0.6)
    }),
  )
}

function Replay({ steps, onExit }: { steps: Step[]; onExit: () => void }) {
  const frames = useMemo(() => replay(steps), [steps])
  const failed = frames.find((frame) => !frame.ok)
  const workers = useMemo(() => schedule(frames.length), [frames.length])
  const canvases = useRef<(HTMLCanvasElement | null)[]>([])
  const root = useRef<HTMLDivElement>(null)
  const [finished, setFinished] = useState(0)

  useEffect(() => {
    const node = root.current
    if (!node) return
    const palette = readPalette(node)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    for (const canvas of canvases.current) {
      if (!canvas) continue
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
    }
    const shownFrame = workers.map(() => -1)
    const paint = (elapsed: number) => {
      let complete = 0
      workers.forEach((worker, index) => {
        let frame = -1
        while (frame + 1 < worker.times.length && worker.times[frame + 1] <= elapsed) frame++
        if (frame === worker.times.length - 1) complete++
        if (frame !== shownFrame[index] && frame >= 0) {
          shownFrame[index] = frame
          const canvas = canvases.current[index]
          if (canvas) {
            draw(canvas, frames[frame].cells, palette)
            canvas.parentElement!.dataset.state =
              frame === worker.times.length - 1 ? (failed ? "fail" : "done") : "run"
          }
        }
      })
      setFinished(complete)
      return complete
    }

    if (reducedMotion()) {
      paint(Number.POSITIVE_INFINITY)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      if (paint(now - start) < WORKERS) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [frames, workers, failed])

  const durations = workers.map((worker) => worker.done).sort((a, b) => a - b)
  const p95 = durations[Math.ceil(durations.length * 0.95) - 1] / 1000
  const allDone = finished === WORKERS

  return (
    <div ref={root} className="replay">
      <div className="replay-grid" role="img" aria-label={`${WORKERS} simulated sessions replaying your workflow`}>
        {workers.map((_, index) => (
          <div
            key={index}
            className="replay-tile"
            data-state="wait"
            style={{ ["--i" as string]: index, ...(index === 0 ? { viewTransitionName: "session-screen" } : {}) }}
          >
            <canvas ref={(node) => void (canvases.current[index] = node)} />
          </div>
        ))}
      </div>

      <div className="replay-foot">
        <p className="replay-stats num" aria-live="polite">
          {allDone ? (
            failed ? (
              <>
                <b className="text-[var(--danger)]">{WORKERS} failed</b> at {failed.step.Type}
              </>
            ) : (
              <>
                <b>{WORKERS} passed</b> · 0 failed · p95 {p95.toFixed(2)} s
              </>
            )
          ) : (
            <>
              Replaying · {finished}/{WORKERS} finished
            </>
          )}
        </p>
        <p className="replay-note">
          Simulated in your browser with the lab workflow&rsquo;s step delays. The real run is{" "}
          <code>3270connect -config workflow.json -headless -concurrent 25</code>.
        </p>
        <button type="button" className="btn sm" onClick={onExit}>
          <ArrowCounterClockwise size={15} weight="bold" />
          Back to the terminal
        </button>
      </div>
    </div>
  )
}

/* --- The live terminal ---------------------------------------------------- */

/** A field's name for a screen reader: the prompt the host drew to its left. */
function labelFor(cells: Cell[][], row: number, col: number) {
  const prompt = cells[row]
    .slice(0, col)
    .map((c) => c.ch)
    .join("")
    .replace(/[.:=>]+/g, " ")
    .trim()
    .split(/\s{2,}/)
    .pop()
  return prompt || `Line action, row ${row + 1}`
}

const keyOf = (event: KeyboardEvent): Aid | null => {
  if (event.key === "Enter") return "enter"
  if (event.key === "Escape") return "clear"
  const pf = /^F([1-9]|1[0-2])$/.exec(event.key)
  return pf && !event.altKey && !event.ctrlKey && !event.metaKey ? (`pf${Number(pf[1]) + (event.shiftKey ? 12 : 0)}` as Aid) : null
}

export function TrySession() {
  const [app, setApp] = useState<AppState>(INITIAL)
  const [typed, setTyped] = useState<Values>(() => shown(INITIAL))
  const [steps, setSteps] = useState<Step[]>(OPENING_STEPS)
  const [freshFrom, setFreshFrom] = useState(OPENING_STEPS.length)
  const [locked, setLocked] = useState(false)
  const [cursor, setCursor] = useState(() => cursorOf(INITIAL))
  const [mode, setMode] = useState<"live" | "replay">("live")
  const [keypad, setKeypad] = useState(true)
  const [copied, setCopied] = useState(false)
  const [announce, setAnnounce] = useState("")
  // The prerendered page carries the build's date in the banner; redraw the
  // rows once in the browser so the screen shows today's.
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])

  const root = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const fieldRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const list = useRef<HTMLOListElement>(null)
  const pending = useRef<number | undefined>(undefined)

  const cells = useMemo(() => grid(app, typed), [app, typed])
  const fields = useMemo(() => inputs(app), [app])
  const closed = app.page === "closed"

  useEffect(() => {
    // Scroll the list itself, never the page: scrollIntoView would drag the
    // whole document down to the hero's last step on load.
    const el = list.current
    if (el) el.scrollTop = el.scrollHeight
  }, [steps])

  /** Focus the field under the host's cursor, or the first one on the screen. */
  const focusCursor = (state: AppState) => {
    const at = cursorOf(state)
    const target =
      inputs(state).find((f) => f.row === at.row && at.col >= f.col && at.col < f.col + f.width) ?? inputs(state)[0]
    if (target) fieldRefs.current[target.name]?.focus()
    else screen.current?.focus()
  }

  const trackCursor = (row: number, col: number, input: HTMLInputElement) =>
    setCursor({ row, col: col + (input.selectionStart ?? 0) })

  const aid = useCallback(
    (key: Aid) => {
      if (locked || app.page === "closed") return
      const hadFocus = root.current?.contains(document.activeElement) ?? false
      const after = submit(app, key, typed)
      const added = stepsFor(app, key, typed, after)
      setLocked(true)

      pending.current = window.setTimeout(
        () => {
          pending.current = undefined
          setFreshFrom(steps.length)
          setSteps((current) => [...current, ...added])
          setApp(after)
          setTyped(shown(after))
          setCursor(cursorOf(after))
          setLocked(false)
          setAnnounce(after.page === "closed" ? "Disconnected." : `${screenId(after.page)}. ${after.msg}`)
          if (hadFocus) requestAnimationFrame(() => focusCursor(after))
        },
        reducedMotion() ? 0 : 240,
      )
    },
    [app, typed, locked, steps.length],
  )

  const onKey = (event: KeyboardEvent) => {
    // A button inside the screen (Reconnect) keeps its own Enter.
    if (event.target instanceof HTMLButtonElement) return
    const key = keyOf(event)
    if (!key) {
      // Typing with the screen focused but no field goes where the cursor is, as on a terminal.
      if (event.target === screen.current && event.key.length === 1 && !event.ctrlKey && !event.metaKey) focusCursor(app)
      return
    }
    event.preventDefault()
    aid(key)
  }

  const reconnect = () => {
    const state = connect()
    setFreshFrom(steps.length)
    setSteps((current) => [...current, ...OPENING_STEPS])
    setApp(state)
    setTyped(shown(state))
    setCursor(cursorOf(state))
    setAnnounce("Connected. PET010, sign on.")
    requestAnimationFrame(() => focusCursor(state))
  }

  const reset = () => {
    // A key still in flight belongs to the recording being discarded.
    window.clearTimeout(pending.current)
    pending.current = undefined
    const state = connect()
    setLocked(false)
    setApp(state)
    setTyped(shown(state))
    setCursor(cursorOf(state))
    setSteps(OPENING_STEPS)
    setFreshFrom(OPENING_STEPS.length)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(workflowJson(steps) + "\n")
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard blocked: the JSON is on screen to select by hand */
    }
  }

  const recorded = steps.some((step) => step.Type.startsWith("Press"))
  const indicator = closed ? "" : locked ? "X SYSTEM" : app.msgErr ? "X -f" : ""

  return (
    <div ref={root} className="session" aria-labelledby="try-title">
      <div className="session-main panel tw">
        {/* 3270Web's title bar: product, the host this tab is on, and the keypad toggle. */}
        <div className="tw-bar">
          <span className="tw-brand">
            <LogoMark variant="3270Web" size={22} />
            3270Web
          </span>
          <span className="tw-host num" title="The bundled pet store, as 3270Web names it">
            {HOST}
          </span>
          <span className="tw-rec" data-on={!closed}>
            <span className="dot live" />
            Recording
          </span>
          <button
            type="button"
            className="tw-icon"
            aria-pressed={keypad}
            onClick={() => setKeypad((on) => !on)}
            title={keypad ? "Hide keypad" : "Show keypad"}
          >
            <Keyboard size={17} weight="bold" />
            <span className="visually-hidden">Keypad</span>
          </button>
        </div>
        <div className="tw-tabs">
          <h2 id="try-title" className="tw-tab">
            Pet Store - Retail &amp; Back Office
          </h2>
          <span className="session-meta">simulated in your browser</span>
        </div>

        {mode === "live" ? (
          <>
            <div className="scr-scroll">
              <div className="tw-screen">
                <div
                  ref={screen}
                  className="scr"
                  tabIndex={-1}
                  onKeyDown={onKey}
                  data-locked={locked}
                  style={{ viewTransitionName: "session-screen" }}
                  onMouseDown={(event) => {
                    // A click on the screen, not on a field, puts you back in the field under the cursor.
                    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement || closed) return
                    event.preventDefault()
                    focusCursor(app)
                  }}
                >
                  {cells.map((row, index) => (
                    <Row key={`${hydrated}-${index}`} cells={row} />
                  ))}

                  {fields.map((field) => (
                    <input
                      key={`${app.page}-${field.name}`}
                      ref={(node) => void (fieldRefs.current[field.name] = node)}
                      className={`scr-field c-${cells[field.row][field.col]?.color ?? "green"}${field.underscore ? " u" : ""}`}
                      style={{
                        top: `calc(${field.row} * var(--scr-lh))`,
                        left: `${field.col}ch`,
                        width: `${field.width}ch`,
                      }}
                      type={field.hidden ? "password" : "text"}
                      inputMode={field.numeric ? "numeric" : undefined}
                      aria-label={labelFor(cells, field.row, field.col)}
                      maxLength={field.width}
                      value={typed[field.name] ?? ""}
                      readOnly={locked}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      enterKeyHint="send"
                      onChange={(event) => {
                        const next = field.numeric ? event.target.value.replace(/\D/g, "") : event.target.value
                        setTyped((current) => ({ ...current, [field.name]: next }))
                      }}
                      onKeyUp={(event) => trackCursor(field.row, field.col, event.currentTarget)}
                      onFocus={(event) => trackCursor(field.row, field.col, event.currentTarget)}
                      onClick={(event) => trackCursor(field.row, field.col, event.currentTarget)}
                    />
                  ))}

                  {closed ? (
                    <div className="scr-closed">
                      <p>Session ended with PF3 on the sign-on screen, and recorded as a Disconnect step.</p>
                      <button type="button" className="btn sm" onClick={reconnect}>
                        Reconnect
                      </button>
                    </div>
                  ) : null}
                </div>

                {/* The operator information area, laid out as 3270Web draws it. */}
                <div className="oia" aria-hidden="true">
                  <span className="oia-seg oia-ready">{closed ? "" : "4-A"}</span>
                  <span className={`oia-seg oia-ind ${indicator ? "warn" : ""}`}>{indicator}</span>
                  <span className="oia-spacer" />
                  <span className="oia-seg">
                    MODEL <b>2</b>
                  </span>
                  <span className="oia-seg">
                    SIZE <b>24x80</b>
                  </span>
                  <span className="oia-seg">
                    CURSOR{" "}
                    <b className="num">
                      {cursor.row + 1},{cursor.col + 1}
                    </b>
                  </span>
                </div>
              </div>
            </div>

            {keypad ? (
              <div className="keypad" role="group" aria-label="3270 keypad">
                <button type="button" className="key key-enter" onClick={() => aid("enter")} disabled={locked || closed}>
                  Enter<small>Enter</small>
                </button>
                <button type="button" className="key" onClick={() => aid("clear")} disabled={locked || closed}>
                  Clear<small>Esc</small>
                </button>
                {PF_KEYS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="key"
                    onClick={() => aid(`pf${n}`)}
                    disabled={locked || closed}
                  >
                    PF{n}
                    <small>F{n}</small>
                  </button>
                ))}
              </div>
            ) : null}
            <p className="tw-hint">
              Sign on as <b>ADMIN</b> / <b>ADMIN</b>, type <b>2</b> for the stock catalogue, then <b>S</b> beside an
              item. Tab moves between fields; F1&ndash;F12 are the PF keys.
            </p>
          </>
        ) : (
          <Replay
            steps={steps}
            onExit={() =>
              transition(() => {
                setMode("live")
              })
            }
          />
        )}

        <p className="visually-hidden" aria-live="polite">
          {announce}
        </p>
      </div>

      <aside className="session-side panel" aria-label="Recorded workflow">
        <div className="panel-head">
          <span className="dot live" />
          <span className="session-title num">workflow.json</span>
          <span className="session-meta">{steps.length} steps</span>
        </div>

        <ol ref={list} className="wf code" aria-live="off">
          <li className="wf-frame">
            <span className="p">{"{ "}</span>
            <span className="k">"Host"</span>
            <span className="p">: </span>
            <span className="s">"localhost"</span>
            <span className="p">, </span>
            <span className="k">"Port"</span>
            <span className="p">: </span>
            <span className="n">3270</span>
            <span className="p">, </span>
            <span className="k">"Steps"</span>
            <span className="p">: [</span>
          </li>
          {steps.map((step, index) => (
            <li key={index} className={index >= freshFrom ? "wf-step fresh" : "wf-step"}>
              <Json value={step} />
              {index < steps.length - 1 ? <span className="p">,</span> : null}
            </li>
          ))}
          <li className="wf-frame">
            <span className="p">{"] }"}</span>
          </li>
        </ol>

        <div className="session-actions">
          <button
            type="button"
            className="btn primary"
            disabled={!recorded}
            onClick={() => transition(() => setMode("replay"))}
            title={recorded ? undefined : "Press a key on the terminal first"}
          >
            <Play size={15} weight="fill" />
            Replay ×{WORKERS}
          </button>
          <button type="button" className="btn" onClick={copy}>
            {copied ? <Check size={15} weight="bold" /> : <Copy size={15} weight="bold" />}
            {copied ? "Copied" : "Copy JSON"}
          </button>
          <button type="button" className="btn ghost" onClick={reset}>
            <ArrowCounterClockwise size={15} weight="bold" />
            Start over
          </button>
        </div>
        <p className="session-foot">
          {recorded ? (
            <>
              This file runs as-is against the real pet store: serve it with{" "}
              <code>3270Web sampleapp --app petstore:3270</code>, then replay with{" "}
              <code>3270connect -config workflow.json -headless</code>.
            </>
          ) : (
            "Every key you send becomes a step, followed by a check on the screen the host answers with."
          )}{" "}
          Passwords are recorded as a <code>{"{{password}}"}</code> placeholder for an injection file.
        </p>
      </aside>
    </div>
  )
}
