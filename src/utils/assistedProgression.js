import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { dashboardSessionSummary } from "./dashboardPrescriptionSummary.js";
import { coachProgressionDecision } from "./playerProgressionFeedback.js";
import { readProgressionMode } from "./progressionMode.js";
import { programFingerprint } from "./programFingerprint.js";
import limits from "./programDocumentSize.js";
import { applySportProgressionToSession, flattenSession } from "./trainingEngine.js";

const same = (left, right) => programFingerprint(left) === programFingerprint(right);
const conflict = () => Object.assign(new Error("Le programme ou le bilan a changé. Rechargez la séance."), {
  code: "dashboard-program-changed",
});

function timestamp(value) {
  if (typeof value?.toMillis === "function") return Math.floor(value.toMillis());
  if (typeof value?.seconds === "number") return value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
  return new Date(value).getTime();
}

function selectedDecision(decision, changes) {
  return { ...decision, targetExerciseIndexes: changes.map(change => change.exerciseIndex) };
}

// Keep the first set of proposals fixed. Re-running the full engine after
// approving one exercise could otherwise introduce a fifth, unreviewed item.
export function buildAssistedPlan(program, completion) {
  const completionId = completion?.id;
  const sessionIndex = completion?.sessionIndex;
  if (readProgressionMode(program) !== "assisted" || typeof completionId !== "string" ||
      ["en_cours", "in_progress"].includes(completion?.status) ||
      !completionId || completionId.includes("/") || !Number.isInteger(sessionIndex) || sessionIndex < 0) return null;
  const completionMs = timestamp(completion.dateEffectuee ?? completion.completedAt ?? completion.validatedAt);
  if (!Number.isFinite(completionMs) || completionMs <= 0) return null;
  const sessionKey = Array.isArray(program.sessions) ? "sessions" : "seances";
  const session = program[sessionKey]?.[sessionIndex];
  const decision = coachProgressionDecision(program, completion);
  if (!session || !Array.isArray(program[sessionKey]) || !decision) return null;

  const previous = program.progressionReviews?.[sessionIndex];
  const journal = previous?.completionId === completionId ? previous : null;
  if (previous && !journal && !(completionMs > previous.completionMs)) return null;
  if (!journal && program.lastCopilotAdjustment?.alertId?.endsWith?.(`__${completionId}`)) return null;

  let changedDetails;
  if (journal) {
    if (completionMs !== journal.completionMs || !same(decision, journal.decision) ||
        !Number.isInteger(journal.revision) || journal.revision < 1 ||
        !Array.isArray(journal.scope) || !journal.scope.every(change => Number.isInteger(change?.exerciseIndex)) ||
        !Array.isArray(journal.accepted) || !Array.isArray(journal.rejected)) return null;
    const done = new Set([...journal.accepted, ...journal.rejected]);
    changedDetails = journal.scope.filter(change => !done.has(change.exerciseIndex));
    if (!changedDetails.length) return null;
    const pending = applySportProgressionToSession(session, selectedDecision(decision, changedDetails));
    if (!same(pending.changedDetails, changedDetails)) return null;
  } else {
    changedDetails = applySportProgressionToSession(session, decision).changedDetails;
  }
  if (!changedDetails.length) return null;
  return {
    sessionKey, sessionIndex, completionId, completionMs, decision, changedDetails,
    revision: journal?.revision || 0,
    syncId: program.lastPlayerSyncCompletionId || null,
    prescription: programFingerprint(dashboardSessionSummary(session)),
  };
}

export function assistedReviewPatch(program, completion, { plan, exerciseIndex, accept, alertId, now }) {
  const current = buildAssistedPlan(program, completion);
  if (!current || !same(current, plan) || typeof accept !== "boolean") throw conflict();
  const { sessionIndex, sessionKey, completionId, completionMs, decision, changedDetails, revision } = current;
  const session = program[sessionKey][sessionIndex];
  const selected = exerciseIndex === undefined ? changedDetails :
    changedDetails.filter(change => change.exerciseIndex === exerciseIndex);
  if (!selected.length) throw conflict();

  const journal = revision ? program.progressionReviews[sessionIndex] : {
    completionId, completionMs, decision, scope: changedDetails, accepted: [], rejected: [],
  };
  const key = accept ? "accepted" : "rejected";
  const next = {
    ...journal, revision: revision + 1,
    [key]: [...journal[key], ...selected.map(change => change.exerciseIndex)],
  };
  const patch = { progressionReviews: { ...program.progressionReviews, [sessionIndex]: next } };
  const flat = flattenSession(session);
  for (const change of selected) {
    const exercise = flat[change.exerciseIndex];
    const synced = exercise?._playerValidatedSync?.completionId;
    if (synced && synced !== completionId) throw conflict();
    const snapshot = Array.isArray(completion.exerciseSnapshots) &&
      completion.exerciseSnapshots.find(entry => entry?.exerciseIndex === change.exerciseIndex);
    if (snapshot?.exerciseId && change.exerciseId != null &&
        String(snapshot.exerciseId) !== String(change.exerciseId) &&
        !snapshot.exerciseIds?.includes?.(String(change.exerciseId))) throw conflict();
    if (change.exerciseId == null && flat.filter(item =>
      (item.nom || item.name || item.title || item.label || "Exercice") === change.exerciseName
    ).length !== 1) throw conflict();
  }
  if (!accept) return patch;
  const applied = applySportProgressionToSession(session, selectedDecision(decision, selected));
  if (!same(applied.changedDetails, selected)) throw conflict();
  const sessions = [...program[sessionKey]];
  sessions[sessionIndex] = applied.session;
  const accepted = next.scope.filter(change => next.accepted.includes(change.exerciseIndex));
  const audit = {
    alertId, sessionIndex, completionId, createdAt: now,
    changedCount: accepted.length, changedDetails: accepted,
    changedFields: [...new Set(accepted.map(change => change.field))],
    targetExerciseIndexes: next.accepted,
  };
  return { ...patch, [sessionKey]: sessions, lastCopilotAdjustment: audit, lastRadarAdjustment: audit };
}

export async function commitAssistedReview({ db, programRef, plan, exerciseIndex, accept, isCurrent }) {
  if (!plan?.completionId || plan.completionId.includes("/") || !isCurrent()) throw conflict();
  const completionRef = doc(programRef, "sessionsEffectuees", plan.completionId);
  return runTransaction(db, async tx => {
    if (!isCurrent()) throw conflict();
    const [programSnap, completionSnap] = await Promise.all([tx.get(programRef), tx.get(completionRef)]);
    if (!programSnap.exists() || !completionSnap.exists() || !isCurrent()) throw conflict();
    const program = programSnap.data();
    const patch = assistedReviewPatch(program, { ...completionSnap.data(), id: completionSnap.id }, {
      plan, exerciseIndex, accept,
      alertId: `feedback__${programRef.parent.parent.id}__${programRef.id}__${completionSnap.id}`,
      now: new Date().toISOString(),
    });
    limits.assertProgramSize({ ...program, ...patch, updatedAt: new Date() }, programRef.path);
    tx.update(programRef, { ...patch, updatedAt: serverTimestamp() });
    return patch;
  });
}
