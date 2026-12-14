import assert from "node:assert/strict";
import { getPreviousLoads } from "../src/utils/playerPreviousLoads.js";

const request = {
  programId: "p", sessionIndex: 0, exerciseIndex: 2, completionId: "current",
  exercise: { id: "press", nom: "Développé" }, setCount: 3,
};
const sets = (values) => values.map((chargeKg, i) => ({ setIndex: i + 1, chargeKg }));
const snapshot = {
  exerciseIndex: 2, exerciseId: "press", exerciseName: "Developpe",
  sets: Object.freeze(sets([60, 62.5, 60]).reverse()),
};
const last = {
  programId: "p", sessionIndex: 0, completionId: "last", exerciseSnapshots: [snapshot],
};
const read = (...history) => getPreviousLoads({ ...request, history });
const withSets = (rows) => ({ ...last, exerciseSnapshots: [{ ...snapshot, sets: rows }] });

assert.deepEqual(read(last), [60, 62.5, 60]);
assert.deepEqual(read({ ...last, exerciseSnapshots: [{ ...snapshot, exerciseId: "" }] }), [60, 62.5, 60]);
for (const override of [
  { completionId: "current" }, { programId: "q" }, { sessionIndex: 1 }, { sessionIndex: null },
  { source: "historique_modifications" }, { source: "sessionsEffectuees+historique_modifications" },
  { exerciseSnapshots: [{ ...snapshot, exerciseIndex: 3 }] },
  { exerciseSnapshots: [{ ...snapshot, exerciseId: "other" }] },
]) {
  const excluded = { ...last, ...override };
  assert.equal(read(excluded), null);
  assert.deepEqual(read(excluded, last), [60, 62.5, 60]);
}
for (const rows of [
  sets([60, 60, 60]), sets([60, 65]), sets([60, 65, 60, 60]),
  ...[0, -1, null, NaN, Infinity, "65"].map((value) => sets([60, value, 70])),
  ...[0, 1, 4, 2.5].map((setIndex) => [...sets([60, 65]), { setIndex, chargeKg: 70 }]),
]) {
  assert.equal(read(withSets(rows), last), null, "never fall back to older loads");
}
console.log("Previous player loads OK");
