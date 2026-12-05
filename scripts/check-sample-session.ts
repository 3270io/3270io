// Self-check for src/lib/sample-session.ts: run with
//   node --experimental-strip-types scripts/check-sample-session.ts
//
// scripts/fixtures/petstore holds screens captured from the real pet store
// (`3270Web sampleapp --app petstore`) through s3270's Ascii(), dates masked.
// Each is replayed here with the same keys and compared cell for cell, so the
// model cannot drift from the application it stands in for.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  INITIAL,
  OPENING_STEPS,
  grid,
  replay,
  shown,
  stepsFor,
  submit,
  type Aid,
  type AppState,
  type Step,
  type Values,
} from "../src/lib/sample-session.ts"

const text = (state: AppState) =>
  grid(state)
    .map((row) => row.map((c) => c.ch).join("").trimEnd())
    .join("\n")
    .replace(/\d{4}-\d{2}-\d{2}/g, "YYYY-MM-DD")
const fixture = (name: string) =>
  readFileSync(new URL(`fixtures/petstore/${name}.txt`, import.meta.url), "utf8")
    .split("\n")
    .slice(0, 24)
    .map((line) => line.trimEnd())
    .join("\n")

/** Press a key with some fields changed; returns the new state and records it. */
const steps: Step[] = [...OPENING_STEPS]
function press(state: AppState, aid: Aid, changes: Values = {}): AppState {
  const typed = { ...shown(state), ...changes }
  const next = submit(state, aid, typed)
  steps.push(...stepsFor(state, aid, typed, next))
  return next
}

const signon = INITIAL
assert.equal(text(signon), fixture("signon"))
assert.equal(text(press(signon, "enter")), fixture("signon-nouser"))
assert.equal(text(press(signon, "enter", { user: "ADMIN" })), fixture("signon-nopass"))

const menu = press(signon, "enter", { user: "ADMIN", pass: "ADMIN" })
assert.equal(text(menu), fixture("menu"))
assert.equal(text(press(menu, "pf3")), fixture("signoff"))

const stock = press(menu, "enter", { opt: "2" })
assert.equal(text(stock), fixture("stock"))
assert.equal(text(press(stock, "pf8")), fixture("stock-p2"))
assert.equal(text(press(press(press(stock, "pf8"), "pf8"), "pf8")), fixture("stock-p4"))
const item = press(stock, "enter", { sel0: "S" })
assert.equal(text(item), fixture("stock-item"))

const cust = press(menu, "enter", { opt: "1" })
assert.equal(text(cust), fixture("cust"))
assert.equal(text(press(cust, "pf8")), fixture("cust-p2"))
assert.equal(text(press(cust, "enter", { sel0: "S" })), fixture("cust-item"))

// A stock receipt, recorded and replayed.
steps.length = 0
steps.push(...OPENING_STEPS)
let state = press(INITIAL, "enter", { user: "ADMIN", pass: "ADMIN" })
state = press(state, "enter", { opt: "2" })
state = press(state, "enter", { sel0: "S" })
state = press(state, "pf5", { imove: "R", iqty: "5", ireason: "DELIVERY" })
assert.equal(state.msg, "Item LIV-0001 saved and received 5. 8 on hand.")
state = press(state, "pf3")
state = press(state, "pf3")
state = press(state, "pf3")
assert.equal(state.page, "signon")
state = press(state, "pf3")
assert.equal(steps.at(-1)?.Type, "Disconnect")

assert.ok(steps.some((s) => s.Text === "{{password}}"), "password recorded as placeholder")
assert.equal(steps.filter((s) => s.Text === "ADMIN").length, 1, "only the user id is recorded in clear")
assert.deepEqual(steps.find((s) => s.Type === "FillString")?.Coordinates, { Row: 11, Column: 21 })

const frames = replay(steps)
assert.equal(frames.length, steps.length, "replay ran every step")
assert.ok(frames.every((f) => f.ok), "every CheckValue passed on replay")

// An error is checked for by its message, and a replay that differs fails.
const refused = press(INITIAL, "enter")
assert.equal(steps.at(-1)?.Text, refused.msg)
const broken = replay([...OPENING_STEPS, { Type: "CheckValue", Coordinates: { Row: 1, Column: 2, Length: 6 }, Text: "PET999" }])
assert.equal(broken.at(-1)?.ok, false)

console.log(`sample-session: ok (12 screens match the real application, ${frames.length} steps replayed)`)
