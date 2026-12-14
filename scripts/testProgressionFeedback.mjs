import assert from "node:assert/strict";
import { applySportProgressionToSession, buildProgressionDecision } from "../src/utils/trainingEngine.js";
import { coachProgressionDecision, progressionSummary } from "../src/utils/playerProgressionFeedback.js";
import { dashboardSessionSummary } from "../src/utils/dashboardPrescriptionSummary.js";
import { dashboardAdjustmentPatch } from "../src/utils/dashboardPrescriptionWrite.js";

const session = { exercises: [
  { charge: 60, reps: 10, repos: 90, series: 3 },
  { duree: 90, repos: 30 },
  { reps: 12, series: 3 },
  { series: 4 },
] };
const base = { sessions: [session], auto_suivi: false };
const good = { rating: 2, completionPct: 100, pain: false, energy: "high" };
function completion(program, feedback) {
  const decision = buildProgressionDecision(program, feedback);
  const summary = progressionSummary(program, decision);
  assert.deepEqual(Object.keys(summary).sort(),
    ["autoEnabled", "direction", "focus", "intensity", "mode", "progressionStrategy", "review"]);
  return {
    difficultyRating: feedback.rating, pourcentageTermine: 100, feedback: { progression: summary },
    exerciseTimings: feedback.exerciseTimings,
  };
}

for (const progressionStrategy of ["secure", "linear", "undulating"]) {
  const program = { ...base, progressionStrategy };
  for (const energy of ["low", "normal", "high"]) {
    for (const rating of [1, 2, 3, 4, 5]) {
      for (const painLevel of ["", "mild", "moderate", "severe"]) {
        const feedback = { ...good, energy, rating, painLevel, pain: Boolean(painLevel) };
        const automatic = buildProgressionDecision(program, feedback);
        const record = completion(program, feedback);
        const decision = coachProgressionDecision(program, record);
        if (!automatic.shouldAdapt) {
          assert.equal(decision, null);
          continue;
        }
        const expected = dashboardSessionSummary(session);
        const preview = applySportProgressionToSession(expected, decision);
        const applied = applySportProgressionToSession(session, automatic);
        assert.deepEqual(preview.changedDetails, applied.changedDetails);
        const audit = { alertId: "feedback__example", changedDetails: preview.changedDetails };
        const patch = dashboardAdjustmentPatch(program, { sessionKey: "sessions", index: 0, expected, decision, audit });
        assert.deepEqual(patch.sessions[0], applied.session);
      }
    }
  }
}

const auto = { ...base, auto_suivi: true };
const record = completion(base, good);
assert.equal(coachProgressionDecision(auto, record), null);
assert.equal(coachProgressionDecision(base, completion(auto, good)), null);
assert.equal(coachProgressionDecision({ ...base, progressionStrategy: "secure" }, record), null);
for (const patch of [{ feedback: null }, { difficultyRating: 5 }, { isPartial: true }, { pourcentageTermine: 95 }]) {
  assert.equal(coachProgressionDecision(base, { ...record, ...patch }), null);
}
for (const patch of [{ focus: "series" }, { intensity: "strong" }, { review: true }, { direction: 2 }]) {
  const progression = { ...record.feedback.progression, ...patch };
  assert.equal(coachProgressionDecision(base, { ...record, feedback: { progression } }), null);
}
const mixed = applySportProgressionToSession(session, coachProgressionDecision(base, record));
assert.deepEqual(mixed.changedFields, ["charge", "duration", "repetitions", "series"]);
console.log("PASS 180 feedback combinations, dashboard preview and transaction parity, invalidation and mixed fields.");

const manual = { ...base, options: { progressionMode: "manual" } };
assert.equal(coachProgressionDecision(manual, record), null);
assert.equal(coachProgressionDecision(base, completion(manual, good)), null);
