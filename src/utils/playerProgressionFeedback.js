import { readProgressionMode } from "./progressionMode.js";
import {
  getExerciseTimingAdjustmentTargets,
  progressionFieldPriority,
  readAutoProgressionEnabled,
  readProgressionStrategy,
} from "./trainingEngine.js";

// Keep the detailed answers in difficulté_notes. Only this bounded summary
// travels with the completion already used by the coach dashboard.
export function progressionSummary(program, decision) {
  return {
    autoEnabled: readAutoProgressionEnabled(program),
    mode: readProgressionMode(program),
    progressionStrategy: readProgressionStrategy(program),
    direction: decision.shouldAdapt ? decision.direction : 0,
    intensity: decision.shouldAdapt ? decision.intensity : "none",
    focus: decision.shouldAdapt ? decision.fieldPriority[0] : null,
    review: Boolean(decision.alertCoach),
  };
}

// A completion is client-writable. Never spread its contents into the decision.
export function coachProgressionDecision(program, completion) {
  const summary = completion?.feedback?.progression;
  if (!summary || summary.autoEnabled !== false || readProgressionMode(program) !== "assisted" ||
      (summary.mode !== undefined && summary.mode !== "assisted") ||
      summary.progressionStrategy !== readProgressionStrategy(program) ||
      completion.isPartial || completion.pourcentageTermine !== 100) return null;

  const { direction, intensity, focus, progressionStrategy } = summary;
  const rating = completion.difficultyRating;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
      ![1, -1].includes(direction) || !["light", "very_light"].includes(intensity) ||
      typeof summary.review !== "boolean" ||
      (direction > 0 && (rating > 2 || summary.review)) ||
      (direction > 0 && progressionStrategy === "secure" && intensity !== "very_light") ||
      (direction < 0 && (intensity !== "light" || focus === "series")) ||
      (direction < 0 && focus === "charge" && !summary.review) ||
      (direction < 0 && focus === "repetitions" && rating !== 5)) return null;
  const fieldPriority = progressionFieldPriority(progressionStrategy, direction, focus);
  if (!fieldPriority) return null;

  return {
    shouldAdapt: true, direction, intensity, fieldPriority,
    progressionStrategy: summary.progressionStrategy, autoEnabled: false,
    targetExerciseIndexes: getExerciseTimingAdjustmentTargets(completion.exerciseTimings, direction),
  };
}
