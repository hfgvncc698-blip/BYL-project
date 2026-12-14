import { getExerciseHistoryIdentity } from "./exerciseHistoryIdentity.js";

// The player supplies validated completions, newest first. Historical edits
// reconstruct a programme and cannot establish the loads actually lifted.
export function getPreviousLoads({
  history, programId, sessionIndex, exerciseIndex, exercise, completionId, setCount,
}) {
  if (!programId || !exercise || !Array.isArray(history) ||
      !Number.isInteger(setCount) || setCount < 2) return null;

  const current = getExerciseHistoryIdentity(exercise);
  for (const record of history) {
    if (record?.programId !== programId || record.sessionIndex == null ||
        Number(record.sessionIndex) !== Number(sessionIndex) ||
        (completionId && record.completionId === completionId) ||
        String(record.source).includes("historique_modifications") ||
        !Array.isArray(record.exerciseSnapshots)) continue;

    const snapshot = record.exerciseSnapshots.find((item) => item?.exerciseIndex === exerciseIndex);
    if (!snapshot) continue;
    const previous = getExerciseHistoryIdentity(snapshot);
    const matches = current.ids.length && previous.ids.length
      ? current.ids.some((id) => previous.ids.includes(id))
      : current.names.some((name) => previous.names.includes(name));
    if (!matches) continue;

    // Never resurrect an older pattern after a uniform or incomplete session.
    if (!Array.isArray(snapshot.sets) || snapshot.sets.length !== setCount) return null;
    const loads = Array(setCount).fill(null);
    for (const set of snapshot.sets) {
      const { setIndex, chargeKg } = set || {};
      if (!Number.isInteger(setIndex) || setIndex < 1 || setIndex > setCount ||
          loads[setIndex - 1] !== null || !Number.isFinite(chargeKg) || chargeKg <= 0) return null;
      loads[setIndex - 1] = chargeKg;
    }
    return new Set(loads).size > 1 ? loads : null;
  }
  return null;
}
