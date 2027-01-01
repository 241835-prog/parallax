const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { opening, view, decide } = require("../dist/show");
const input = JSON.parse(fs.readFileSync(process.argv[2])),
  events = Array.isArray(input) ? input : input.events;
const at = Number(process.argv[3] ?? events.length);
if (!Number.isInteger(at) || at < 0 || at > events.length)
  throw Error("Unknown decision");
let state = opening(events[0]?.snapshot?.score, events[0]?.snapshot?.model);
for (const e of events.slice(0, at)) {
  if (e.version !== state.version + 1)
    throw Error("Unexpected order at " + e.version);
  state = decide(state, e.command, e.actor);
  try {
    assert.deepEqual(state, e.snapshot);
  } catch {
    throw Error("Earliest journal divergence at version " + e.version);
  }
}
console.log(
  JSON.stringify(
    { verified: true, version: state.version, state: view(state) },
    null,
    2,
  ),
);
