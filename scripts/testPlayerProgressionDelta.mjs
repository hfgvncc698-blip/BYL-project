import assert from "node:assert/strict";
import { applySportProgressionToSession, buildProgressionDecision } from "../src/utils/trainingEngine.js";
import { formatPlayerDelta, latestPlayerAdjustment } from "../src/utils/playerProgressionDelta.js";

const decision = buildProgressionDecision({}, { rating: 1, energy: "high", pain: false, completionPct: 100 });
const { session, changedDetails } = applySportProgressionToSession(
  { exercises: [{ id: "a", nom: "Squat", charge: 60 }] }, decision
);
const flat = session.exercises;
const auto = { sessionIndex: 0, updatedAt: "2026-01-01T10:00:00Z", changedDetails };
const coach = { sessionIndex: 0, createdAt: "2026-01-02T10:00:00Z", changedDetails };
const select = (a, c, exercises = flat) =>
  latestPlayerAdjustment({ lastAutoProgression: a, lastCopilotAdjustment: c }, 0, exercises, 0);
const change = select(auto);
assert.equal(change.source, "auto");
assert.equal(change.key, "charge");
assert.equal(select(auto, coach).source, "coach");
assert.equal(select(auto, { ...coach, sessionIndex: 1 }).source, "auto");
assert.equal(select(auto, { ...coach, createdAt: auto.updatedAt }), null);
assert.equal(select(auto, { ...coach, createdAt: "invalid" }), null);
assert.equal(select(auto, { ...coach, changedDetails: [] }), null);
assert.equal(select({ ...auto, changedDetails: undefined }), null);
assert.equal(select(auto, null, [{ id: "b", nom: "Squat" }]), null);
assert.equal(select(auto, null, [{ id: "a", nom: "Other" }]), null);
const legacy = { ...coach, changedDetails: [{ ...changedDetails[0], exerciseId: undefined }] };
assert.equal(select(null, legacy).source, "coach");
assert.equal(select(null, legacy, [...flat, ...flat]), null);
for (const [field, key] of Object.entries({ rest: "repos", duration: "temps", repetitions: "repetitions", series: "series", distance: "distance" })) {
  assert.equal(select({ ...auto, changedDetails: [{ ...changedDetails[0], field }] }).key, key);
}
const params = { prescribed: 61.5, value: 61.5, convert: (v) => v, unit: "kg", locale: "fr" };
assert.equal(formatPlayerDelta(change, params).text, "+1,5 kg");
assert.equal(formatPlayerDelta(change, { ...params, value: 65 }), null);
assert.equal(formatPlayerDelta(change, { ...params, prescribed: 65 }), null);
const lb = (v) => +(v * 2.2046226218).toFixed(2);
assert.equal(formatPlayerDelta(change, { ...params, convert: lb, unit: "lb", value: lb(61.5) }).text, "+3,3 lb");
assert.equal(formatPlayerDelta({ before: 75, after: 60 }, {
  ...params, prescribed: 60, value: 60, time: true, unit: "s",
}).text, "−15 s");
assert.equal(formatPlayerDelta({ before: 100, after: 101 }, {
  ...params, prescribed: 101, value: 0.06, convert: (v) => +(v / 1609).toFixed(2), unit: "mi",
}), null);
console.log("PASS signed deltas, units, audit dates, identity, stale and overridden values");
