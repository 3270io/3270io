/**
 * An in-browser model of 3270Connect's bundled sample application
 * (`3270connect -runApp 1`, sampleapps/app1/app1.go): the same two screens,
 * the same validation messages, the same field positions.
 *
 * Positions follow the data stream, not the eye: every field begins with an
 * attribute byte that occupies a cell, so a field defined at column 27 shows
 * its text from column 28. That is why the workflow 3270Connect replays
 * against this application addresses the title at Row 1, Column 29 and the
 * first input at Row 5, Column 21 (both 1-based) — and why a recording made
 * here is a workflow the real binary can run.
 */

export const ROWS = 24
export const COLS = 80

export type Kind = "prot" | "bright" | "error" | "reverse" | "input"
export type FieldName = "fname" | "lname" | "password"
export type Aid = "enter" | "pf3"
export type ScreenId = "signon" | "result" | "closed"

export interface Segment {
  row: number // 0-based
  col: number // 0-based, first display cell (after the attribute byte)
  text: string
  kind: Kind
}

export interface InputField {
  name: FieldName
  label: string
  row: number
  col: number
  length: number
  hidden?: boolean
}

export const TITLE = "3270 Example Application"
export const RESULT_HEADLINE = "Thank you for submitting your name."

export const INPUT_FIELDS: InputField[] = [
  { name: "fname", label: "First Name", row: 4, col: 20, length: 20 },
  { name: "lname", label: "Last Name", row: 5, col: 20, length: 20 },
  { name: "password", label: "Password", row: 6, col: 20, length: 20, hidden: true },
]

export type Values = Record<FieldName, string>

export const EMPTY: Values = { fname: "", lname: "", password: "" }

export interface AppState {
  screen: ScreenId
  values: Values
  error: string
}

export const INITIAL: AppState = { screen: "signon", values: { ...EMPTY }, error: "" }

const pad = (count: number) => (count === 1 ? "" : "s")

export function segments(state: AppState): Segment[] {
  if (state.screen === "closed") return []
  const title: Segment = { row: 0, col: 28, text: TITLE, kind: "bright" }
  const exit: Segment = { row: 22, col: 1, text: "PF3 Exit", kind: "prot" }

  if (state.screen === "signon") {
    return [
      title,
      { row: 2, col: 1, text: "Welcome to the go3270 example application. Please enter your name.", kind: "prot" },
      { row: 4, col: 1, text: "First Name  . . .", kind: "prot" },
      { row: 5, col: 1, text: "Last Name . . . .", kind: "prot" },
      { row: 6, col: 1, text: "Password  . . . .", kind: "prot" },
      { row: 8, col: 1, text: "Press", kind: "prot" },
      { row: 8, col: 7, text: "enter", kind: "bright" },
      { row: 8, col: 13, text: "to submit your name.", kind: "prot" },
      { row: 10, col: 1, text: state.error, kind: "error" },
      exit,
    ]
  }

  const length = state.values.password.trim().length
  return [
    title,
    { row: 2, col: 1, text: `${RESULT_HEADLINE} Here's what I know:`, kind: "prot" },
    { row: 4, col: 1, text: "Your first name is", kind: "prot" },
    { row: 4, col: 20, text: state.values.fname, kind: "prot" },
    { row: 5, col: 1, text: "And your last name is", kind: "prot" },
    { row: 5, col: 23, text: state.values.lname, kind: "prot" },
    { row: 6, col: 1, text: `Your password was ${length} character${pad(length)} long`, kind: "prot" },
    { row: 8, col: 1, text: "Press", kind: "prot" },
    { row: 8, col: 7, text: "enter", kind: "bright" },
    { row: 8, col: 13, text: "to enter your name again, or", kind: "prot" },
    { row: 8, col: 42, text: "PF3", kind: "bright" },
    { row: 8, col: 46, text: "to quit and disconnect.", kind: "prot" },
    { row: 11, col: 1, text: "Here is a field with extended attributes.", kind: "reverse" },
    exit,
  ]
}

/** What the host does with an AID key and the fields the terminal sent. */
export function submit(state: AppState, aid: Aid, typed: Values): AppState {
  if (state.screen === "closed") return state
  if (aid === "pf3") return { screen: "closed", values: { ...EMPTY }, error: "" }

  if (state.screen === "result") {
    // Back to sign-on: names carried over, password always cleared.
    return { screen: "signon", values: { ...state.values, password: "" }, error: "" }
  }

  const fname = typed.fname.trim()
  const lname = typed.lname.trim()
  const error =
    !fname && !lname
      ? "First and Last Name fields are required."
      : !fname
        ? "First Name field is required."
        : !lname
          ? "Last Name field is required."
          : ""

  if (error) return { screen: "signon", values: { ...typed, password: "" }, error }
  return { screen: "result", values: { ...typed }, error: "" }
}

export interface Cell {
  ch: string
  kind: Kind | null
}

/** The screen as 24×80 cells — what an AsciiScreenGrab or a CheckValue reads. */
export function grid(state: AppState, typed: Values = state.values): Cell[][] {
  const cells: Cell[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => ({ ch: " ", kind: null })),
  )
  for (const segment of segments(state)) {
    ;[...segment.text].forEach((ch, index) => {
      const col = segment.col + index
      if (col < COLS) cells[segment.row][col] = { ch, kind: segment.kind }
    })
  }
  if (state.screen === "signon") {
    for (const field of INPUT_FIELDS) {
      const value = typed[field.name]
      for (let index = 0; index < field.length; index++) {
        // A hidden field still occupies its cells; it just shows nothing.
        const ch = field.hidden ? " " : (value[index] ?? " ")
        cells[field.row][field.col + index] = { ch, kind: "input" }
      }
    }
  }
  return cells
}

export function textAt(cells: Cell[][], row1: number, col1: number, length: number): string {
  return cells[row1 - 1]
    .slice(col1 - 1, col1 - 1 + length)
    .map((cell) => cell.ch)
    .join("")
}

/* --------------------------------------------------------------------------
   Recording: the steps 3270Connect's workflow format would hold for what the
   visitor just did. Keys are the real ones — Type, Coordinates, Text — and
   coordinates are 1-based.
   -------------------------------------------------------------------------- */

export interface Step {
  Type: string
  Coordinates?: { Row: number; Column: number; Length?: number }
  Text?: string
}

export const at = (row: number, col: number, length?: number) =>
  length === undefined ? { Row: row + 1, Column: col + 1 } : { Row: row + 1, Column: col + 1, Length: length }

export const OPENING_STEPS: Step[] = [
  { Type: "Connect" },
  { Type: "CheckValue", Coordinates: at(0, 28, TITLE.length), Text: TITLE },
]

/** The steps an AID key adds: the modified fields, the key, then a check on
 *  whatever the host answered with. Passwords are recorded as a placeholder
 *  for an injection file, never as the characters typed. */
export function stepsFor(before: AppState, aid: Aid, typed: Values, after: AppState): Step[] {
  const steps: Step[] = []
  if (before.screen === "signon") {
    for (const field of INPUT_FIELDS) {
      if (typed[field.name] === before.values[field.name]) continue
      const text = field.hidden ? "{{password}}" : typed[field.name]
      steps.push({ Type: "FillString", Coordinates: at(field.row, field.col), Text: text })
    }
  }
  steps.push({ Type: aid === "enter" ? "PressEnter" : "PressPF3" })

  if (after.screen === "closed") steps.push({ Type: "Disconnect" })
  else if (after.screen === "result")
    steps.push({ Type: "CheckValue", Coordinates: at(2, 1, RESULT_HEADLINE.length), Text: RESULT_HEADLINE })
  else if (after.error)
    steps.push({ Type: "CheckValue", Coordinates: at(10, 1, after.error.length), Text: after.error })
  else steps.push({ Type: "CheckValue", Coordinates: at(0, 28, TITLE.length), Text: TITLE })
  return steps
}

export function workflowJson(steps: Step[]): string {
  return JSON.stringify({ Host: "localhost", Port: 3270, Steps: steps }, null, 2)
}

/* --------------------------------------------------------------------------
   Replay: run a recorded workflow against the same model, one frame per step,
   the way a 3270Connect worker would. CheckValue really compares, so a frame
   can fail.
   -------------------------------------------------------------------------- */

export interface Frame {
  cells: Cell[][]
  step: Step
  ok: boolean
}

const PLACEHOLDER = "s3cret" // stands in for {{password}} from an injection file

export function replay(steps: Step[]): Frame[] {
  let state: AppState = { screen: "closed", values: { ...EMPTY }, error: "" }
  let typed: Values = { ...EMPTY }
  const frames: Frame[] = []

  for (const step of steps) {
    let ok = true
    switch (step.Type) {
      case "Connect":
        state = { ...INITIAL, values: { ...EMPTY } }
        typed = { ...EMPTY }
        break
      case "FillString": {
        const field = INPUT_FIELDS.find(
          (f) => f.row + 1 === step.Coordinates?.Row && f.col + 1 === step.Coordinates?.Column,
        )
        if (!field || state.screen !== "signon") ok = false
        else typed = { ...typed, [field.name]: step.Text === "{{password}}" ? PLACEHOLDER : (step.Text ?? "") }
        break
      }
      case "PressEnter":
      case "PressPF3":
        state = submit(state, step.Type === "PressEnter" ? "enter" : "pf3", typed)
        typed = { ...state.values }
        break
      case "CheckValue": {
        const c = step.Coordinates!
        ok = textAt(grid(state, typed), c.Row, c.Column, c.Length ?? 0) === step.Text
        break
      }
      case "Disconnect":
        state = { screen: "closed", values: { ...EMPTY }, error: "" }
        break
    }
    frames.push({ cells: grid(state, typed), step, ok })
    if (!ok) break
  }
  return frames
}
