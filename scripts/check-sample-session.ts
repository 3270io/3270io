// Self-check for src/lib/sample-session.ts: run with
//   node --experimental-strip-types scripts/check-sample-session.ts
import assert from "node:assert/strict"
import { INITIAL, OPENING_STEPS, grid, replay, stepsFor, submit, textAt, type Values } from "../src/lib/sample-session.ts"

// Empty submit -> the app's own error, and the recording checks for it.
let state = INITIAL
const blank: Values = { fname: "", lname: "", password: "" }
let next = submit(state, "enter", blank)
assert.equal(next.error, "First and Last Name fields are required.")
const steps = [...OPENING_STEPS, ...stepsFor(state, "enter", blank, next)]
state = next

const typed: Values = { fname: "Ada", lname: "Lovelace", password: "pw" }
next = submit(state, "enter", typed)
assert.equal(next.screen, "result")
steps.push(...stepsFor(state, "enter", typed, next))
assert.ok(steps.some((s) => s.Text === "{{password}}"), "password recorded as placeholder")
assert.ok(!JSON.stringify(steps).includes('"pw"'), "password never recorded")
state = next

next = submit(state, "pf3", state.values)
steps.push(...stepsFor(state, "pf3", state.values, next))
assert.equal(steps.at(-1)?.Type, "Disconnect")

const frames = replay(steps)
assert.equal(frames.length, steps.length, "replay ran every step")
assert.ok(frames.every((f) => f.ok), "every CheckValue passed on replay")

// Coordinates agree with 3270Connect's lab/workflow-sampleapp.json, the
// workflow the project itself replays against this application.
const signon = grid(INITIAL)
assert.equal(textAt(signon, 1, 29, 24), "3270 Example Application")
const fills = [{ Row: 5, Column: 21 }, { Row: 6, Column: 21 }]
assert.deepEqual(steps.filter((s) => s.Type === "FillString").slice(-3, -1).map((s) => s.Coordinates), fills)

console.log(`sample-session: ok (${steps.length} steps replayed)`)
