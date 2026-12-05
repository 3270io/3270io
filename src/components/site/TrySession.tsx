import { ArrowCounterClockwise, Check, Copy, Play } from "@phosphor-icons/react"
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { flushSync } from "react-dom"
import {
  COLS,
  EMPTY,
  INITIAL,
  INPUT_FIELDS,
  OPENING_STEPS,
  ROWS,
  grid,
  replay,
  stepsFor,
  submit,
  workflowJson,
  type Aid,
  type AppState,
  type Cell,
  type FieldName,
  type Step,
  type Values,
} from "@/lib/sample-session"

const WORKERS = 25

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

/** One row as runs of same-attribute text, so a row is a single line of
 *  monospaced spans and every cell lands on its column. */
function Row({ cells }: { cells: Cell[] }) {
  const runs: { kind: Cell["kind"]; text: string }[] = []
  for (const cell of cells) {
    // Input cells are drawn by the <input> laid over them.
    const kind = cell.kind === "input" ? null : cell.kind
    const ch = cell.kind === "input" ? " " : cell.ch
    const last = runs[runs.length - 1]
    if (last && last.kind === kind) last.text += ch
    else runs.push({ kind, text: ch })
  }
  return (
    <div className="scr-row">
      {runs.map((run, index) =>
        run.kind ? (
          <span key={index} className={`k-${run.kind}`}>
            {run.text}
          </span>
        ) : (
          run.text
        ),
      )}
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

function readPalette(node: HTMLElement) {
  const style = getComputedStyle(node)
  const v = (name: string) => style.getPropertyValue(name).trim()
  return {
    prot: v("--text-2"),
    bright: v("--text"),
    error: v("--danger"),
    reverse: v("--info"),
    input: v("--accent"),
    line: v("--line-strong"),
  }
}

function draw(canvas: HTMLCanvasElement, cells: Cell[][], palette: ReturnType<typeof readPalette>) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  const sx = canvas.width / COLS
  const sy = canvas.height / ROWS
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind === "input") {
        ctx.fillStyle = palette.line
        ctx.fillRect(c * sx, (r + 1) * sy - Math.max(1, sy * 0.18), sx, Math.max(1, sy * 0.18))
      }
      if (cell.ch === " " || !cell.kind) return
      ctx.fillStyle = palette[cell.kind]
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
    const shown = workers.map(() => -1)
    const paint = (elapsed: number) => {
      let complete = 0
      workers.forEach((worker, index) => {
        let frame = -1
        while (frame + 1 < worker.times.length && worker.times[frame + 1] <= elapsed) frame++
        if (frame === worker.times.length - 1) complete++
        if (frame !== shown[index] && frame >= 0) {
          shown[index] = frame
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
          Back to the screen
        </button>
      </div>
    </div>
  )
}

/* --- The live screen ------------------------------------------------------ */

export function TrySession() {
  const [app, setApp] = useState<AppState>(INITIAL)
  const [typed, setTyped] = useState<Values>({ ...EMPTY })
  const [steps, setSteps] = useState<Step[]>(OPENING_STEPS)
  const [freshFrom, setFreshFrom] = useState(OPENING_STEPS.length)
  const [locked, setLocked] = useState(false)
  const [cursor, setCursor] = useState({ row: 5, col: 21 })
  const [mode, setMode] = useState<"live" | "replay">("live")
  const [copied, setCopied] = useState(false)
  const [announce, setAnnounce] = useState("")

  const root = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const inputs = useRef<Partial<Record<FieldName, HTMLInputElement | null>>>({})
  const list = useRef<HTMLOListElement>(null)
  const pending = useRef<number | undefined>(undefined)

  const cells = useMemo(() => grid(app, typed), [app, typed])

  useEffect(() => {
    // Scroll the list itself, never the page: scrollIntoView would drag the
    // whole document down to the hero's last step on load.
    const el = list.current
    if (el) el.scrollTop = el.scrollHeight
  }, [steps])

  const trackCursor = (name: FieldName, input: HTMLInputElement) => {
    const field = INPUT_FIELDS.find((f) => f.name === name)!
    setCursor({ row: field.row + 1, col: field.col + 1 + (input.selectionStart ?? 0) })
  }

  const aid = useCallback(
    (key: Aid) => {
      if (locked || app.screen === "closed") return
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
          setTyped({ ...after.values })
          setLocked(false)
          setAnnounce(
            after.screen === "closed"
              ? "Disconnected."
              : after.screen === "result"
                ? "Thank you for submitting your name."
                : after.error || "Sign-on screen.",
          )
          if (!hadFocus) return
          requestAnimationFrame(() => {
            if (after.screen === "signon") {
              const target = INPUT_FIELDS.find((f) => !after.values[f.name].trim()) ?? INPUT_FIELDS[0]
              inputs.current[target.name]?.focus()
            } else {
              screen.current?.focus()
            }
          })
        },
        reducedMotion() ? 0 : 240,
      )
    },
    [app, typed, locked, steps.length],
  )

  const onKey = (event: KeyboardEvent) => {
    // A button inside the screen (Reconnect) keeps its own Enter.
    if (event.target instanceof HTMLButtonElement) return
    if (event.key === "Enter") {
      event.preventDefault()
      aid("enter")
    } else if (event.key === "F3") {
      event.preventDefault()
      aid("pf3")
    }
  }

  const reconnect = () => {
    setFreshFrom(steps.length)
    setSteps((current) => [...current, ...OPENING_STEPS])
    setApp(INITIAL)
    setTyped({ ...EMPTY })
    setAnnounce("Connected. Sign-on screen.")
  }

  const reset = () => {
    // A submission still in flight belongs to the recording being discarded.
    window.clearTimeout(pending.current)
    pending.current = undefined
    setLocked(false)
    setApp(INITIAL)
    setTyped({ ...EMPTY })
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

  const recorded = steps.some((step) => step.Type === "PressEnter")
  const status =
    app.screen === "closed" ? "Not connected" : locked ? "X SYSTEM" : app.error ? "Input error" : ""

  return (
    <div ref={root} className="session" aria-labelledby="try-title">
      <div className="session-main panel">
        <div className="panel-head">
          <span className={`dot ${app.screen === "closed" ? "" : "live"}`} />
          <h2 id="try-title" className="session-title">
            Try it: the bundled sample application
          </h2>
          <span className="session-meta">simulated in your browser</span>
        </div>

        {mode === "live" ? (
          <>
            <div className="scr-scroll">
              <div
                ref={screen}
                className="scr"
                tabIndex={-1}
                onKeyDown={onKey}
                data-locked={locked}
                style={{ viewTransitionName: "session-screen" }}
                onMouseDown={(event) => {
                  if (event.target !== event.currentTarget || app.screen !== "signon") return
                  event.preventDefault()
                  const target = INPUT_FIELDS.find((f) => !typed[f.name]) ?? INPUT_FIELDS[0]
                  inputs.current[target.name]?.focus()
                }}
              >
                {cells.map((row, index) => (
                  <Row key={index} cells={row} />
                ))}

                {app.screen === "signon"
                  ? INPUT_FIELDS.map((field) => (
                      <input
                        key={field.name}
                        ref={(node) => void (inputs.current[field.name] = node)}
                        className="scr-field"
                        style={{ top: `calc(${field.row} * var(--scr-lh))`, left: `${field.col}ch`, width: `${field.length}ch` }}
                        type={field.hidden ? "password" : "text"}
                        aria-label={field.label}
                        maxLength={field.length}
                        value={typed[field.name]}
                        readOnly={locked}
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        enterKeyHint="send"
                        onChange={(event) => setTyped((current) => ({ ...current, [field.name]: event.target.value }))}
                        onKeyUp={(event) => trackCursor(field.name, event.currentTarget)}
                        onFocus={(event) => trackCursor(field.name, event.currentTarget)}
                        onClick={(event) => trackCursor(field.name, event.currentTarget)}
                      />
                    ))
                  : null}

                {app.screen === "closed" ? (
                  <div className="scr-closed">
                    <p>Session ended with PF3, and recorded as a Disconnect step.</p>
                    <button type="button" className="btn sm" onClick={reconnect}>
                      Reconnect
                    </button>
                  </div>
                ) : null}
              </div>

              {/* The operator information area: the status line under every 3270 screen. */}
              <div className="oia" aria-hidden="true">
                <span className="oia-box">4</span>
                <span>{app.screen === "closed" ? " " : "A"}</span>
                <span className="oia-host">localhost:3270</span>
                <span className={`oia-status ${locked || app.error ? "warn" : ""}`}>{status}</span>
                <span className="oia-pos num">
                  {String(cursor.row).padStart(3, "0")}/{String(cursor.col).padStart(3, "0")}
                </span>
              </div>
            </div>

            <div className="pfbar" role="group" aria-label="Function keys">
              <button type="button" className="pfkey" onClick={() => aid("enter")} disabled={locked || app.screen === "closed"}>
                <kbd>Enter</kbd> Submit
              </button>
              <button type="button" className="pfkey" onClick={() => aid("pf3")} disabled={locked || app.screen === "closed"}>
                <kbd>PF3</kbd> Exit
              </button>
              <span className="pfbar-hint">Type in the fields. Tab moves between them; Enter sends; F3 is PF3.</span>
            </div>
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
            title={recorded ? undefined : "Submit the screen once first"}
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
          {recorded
            ? "This file runs as-is: start the sample with 3270connect -runApp 1, then replay it with 3270connect -config workflow.json -headless."
            : "Fill in a name and press Enter. Each key you send becomes a step."}{" "}
          Passwords are recorded as a <code>{"{{password}}"}</code> placeholder for an injection file.
        </p>
      </aside>
    </div>
  )
}
