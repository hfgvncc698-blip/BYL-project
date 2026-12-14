import assert from "node:assert/strict";
import {
  applySportProgressionToSession,
  buildProgressionDecision,
  progressionFieldPriority,
  readAutoProgressionEnabled,
  readProgressionStrategy,
} from "../src/utils/trainingEngine.js";

const good = { rating: 1, energy: "high", pain: false, completionPct: 100 };
const decide = (feedback = good, strategy = "linear") =>
  buildProgressionDecision({ progressionStrategy: strategy }, feedback);
const adapt = (exercise, decision = decide()) => {
  const session = { exercises: [exercise] };
  const initial = structuredClone(session);
  const result = applySportProgressionToSession(session, decision);
  assert.deepEqual(session, initial);
  const next = result.session.exercises[0];
  const changes = Object.keys(next).filter((key) => JSON.stringify(next[key]) !== JSON.stringify(exercise[key]));
  assert.equal(changes.length, result.changedCount);
  assert.ok(changes.length <= 1);
  assert.equal(result.changedDetails.length, result.changedCount);
  return next;
};

assert.equal(readAutoProgressionEnabled({}), true);
assert.equal(readAutoProgressionEnabled({ auto_suivi: false, autoProgressionEnabled: true }), false);
assert.equal(readAutoProgressionEnabled({ options: { auto_suivi: false } }), false);
assert.equal(readAutoProgressionEnabled({ autoProgressionEnabled: false }), false);
assert.equal(readProgressionStrategy({ progression: { strategy: "secure" } }), "secure");
assert.equal(readProgressionStrategy({ progressionTemplate: { strategy: "undulating" } }), "undulating");
assert.equal(readProgressionStrategy({ progressionStrategy: "unknown" }), "linear");

for (const strategy of ["linear", "secure", "undulating"]) {
  for (const feedback of [good, { ...good, rating: 5 }, { ...good, energy: "low" },
    { ...good, painLevel: "moderate", pain: true }, { completionPct: 60 }, {}]) {
    const { direction, fieldPriority } = decide(feedback, strategy);
    assert.deepEqual(progressionFieldPriority(strategy, direction, fieldPriority[0]), fieldPriority);
    assert.equal(new Set(fieldPriority).size, 6);
  }
}
assert.equal(progressionFieldPriority("undulating", 1, "charge"), null);
assert.equal(progressionFieldPriority("linear", 1, "series"), null);
assert.equal(progressionFieldPriority("secure", 1, "rest"), null);
assert.equal(progressionFieldPriority("legacy", -1, "charge"), null);
assert.equal(progressionFieldPriority("linear", -1, "unknown"), null);
assert.equal(progressionFieldPriority("linear", 2, "charge"), null);

const strength = { charge: 60, reps: 10, repos: 90, series: 3 };
assert.deepEqual(adapt(strength), { ...strength, charge: 61.5 });
assert.deepEqual(adapt(strength, decide(good, "secure")), { ...strength, charge: 60.75 });
assert.deepEqual(adapt(strength, decide(good, "undulating")), { ...strength, reps: 11 });
assert.deepEqual(adapt(strength, decide({ ...good, energy: "low" })), { ...strength, repos: 105 });
assert.deepEqual(adapt(strength, decide({ ...good, rating: 5 })), { ...strength, reps: 9 });
assert.deepEqual(adapt(strength, decide({ ...good, painLevel: "moderate", pain: true })), { ...strength, charge: 57 });
assert.deepEqual(adapt({ charge: 12, duree: 90 }), { charge: 12, duree: 105 });
assert.deepEqual(adapt({ charge: 12, distance: 100 }), { charge: 12, distance: 105 });
const repsOnly = { ...strength, optionsOrder: ["Répétitions"] };
assert.deepEqual(adapt(repsOnly), { ...repsOnly, reps: 11 });
assert.deepEqual(adapt({ ...strength, optionsOrder: [] }), { ...strength, optionsOrder: [] });

for (const feedback of [
  {}, { rating: 1 }, { completionPct: null }, { completionPct: "" }, { completionPct: 70 },
  ...[null, 0, 3, 4, 6].map((rating) => ({ ...good, rating })),
  { ...good, energy: undefined }, { ...good, pain: undefined }, { ...good, completionPct: undefined },
  { ...good, completionPct: 90 }, { ...good, pain: true }, { ...good, painLevel: "severe", pain: true },
]) {
  const decision = decide(feedback);
  assert.equal(decision.shouldAdapt, false, JSON.stringify(feedback));
  assert.deepEqual(adapt(strength, decision), strength);
}

const partial = decide({ completionPct: 65 });
assert.deepEqual(adapt(strength, partial), { ...strength, series: 2 });
assert.deepEqual(adapt({ series: 3 }), { series: 4 });
assert.deepEqual(adapt({ series: 3 }, decide(good, "secure")), { series: 3 });
assert.deepEqual(adapt({ series: 1 }, partial), { series: 1 });
assert.deepEqual(adapt({ series: 6 }), { series: 6 });
assert.deepEqual(adapt({ series: 9 }, partial), { series: 9 });
for (const flags of [
  { seriesDetails: [{}] }, { series_sets: [{}] }, { sets: [{}] }, { perSet: true },
  { seriesDiff: true }, { seriesDiffSource: "builder" }, { _playerValidatedSync: { configuredSeriesDiff: true } },
]) {
  const exercise = { series: 3, ...flags };
  assert.deepEqual(adapt(exercise, partial), exercise);
}
for (const key of ["linkNext", "chainNext", "linkedNext", "linkWithNext", "link", "suivantLie", "chain"]) {
  const session = { corps: [{ series: 3, [key]: true }], bonus: [{ series: 3 }] };
  assert.equal(applySportProgressionToSession(session, partial).changedCount, 0);
}

// A rounded no-op or a bound cannot produce a change in the wrong direction.
assert.deepEqual(adapt({ charge: 1, reps: 10 }), { charge: 1, reps: 11 });
assert.deepEqual(adapt({ repos: 10 }), { repos: 10 });
assert.deepEqual(adapt({ duree: 10 }, partial), { duree: 10 });
assert.deepEqual(adapt({ reps: 1 }, partial), { reps: 1 });
const timed = decide({ ...good, exerciseTimings: [
  { exerciseIndex: 0, plannedSeconds: 100, actualSeconds: 100 },
  { exerciseIndex: 1, plannedSeconds: 100, actualSeconds: 70 },
] });
assert.deepEqual(timed.targetExerciseIndexes, [1]);
const session = { exercises: [strength, { ...strength }] };
const result = applySportProgressionToSession(session, timed);
assert.equal(result.changedCount, 1);
assert.deepEqual(result.changedDetails[0], {
  exerciseIndex: 1, exerciseName: "Exercice", field: "charge", before: 60, after: 61.5,
});
assert.deepEqual(applySportProgressionToSession(session, timed), result);
assert.equal(applySportProgressionToSession({ echauffement: [strength], retourCalme: [strength] }, decide()).changedCount, 0);
console.log("PASS sport progression: strategy, feedback, active fields, series, bounds, targeting and immutability");
