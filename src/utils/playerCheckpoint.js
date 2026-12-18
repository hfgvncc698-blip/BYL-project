import { runTransaction } from "firebase/firestore";
import { assertPrivateTicket, privateTicket } from "./privateSession.js";
import { isSessionValidatedRecord } from "./sessionCompletion.js";

// Firestore cannot store nested arrays (Map entries, sets, exercise drafts).
// Keep the revision readable without parsing the entire workout.
export function encodeCheckpoint(state) {
  // Cycle activity is computed on both the server and dashboard without parsing payload.
  return {
    version: 2, checkpointUpdatedAt: state.checkpointUpdatedAt,
    phase: state.phase ?? null, pausedPhase: state.pausedPhase ?? null,
    sessionElapsed: { startedAt: state.sessionElapsed?.startedAt || 0 },
    performedSets: (state.performedSets || []).map(([key]) => String(key)),
    payload: JSON.stringify(state),
  };
}

export function decodeCheckpoint(envelope) {
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) return null;
  let state = envelope;
  if (envelope.version === 2) {
    try {
      state = JSON.parse(envelope.payload);
    } catch {
      return null;
    }
    if (!state || !Number.isFinite(envelope.checkpointUpdatedAt) ||
        state.checkpointUpdatedAt !== envelope.checkpointUpdatedAt) return null;
  } else if (envelope.version != null && envelope.version !== 1) return null;
  for (const entries of [state.performanceDrafts, state.performedSets]) {
    if (entries != null && (!Array.isArray(entries) ||
        !entries.every(entry => Array.isArray(entry) && entry.length === 2))) return null;
  }
  return state;
}

export async function saveCheckpoint(db, ref, data, expectedAt, transact = runTransaction) {
  const ticket = privateTicket();
  const nextAt = data.resumeState?.checkpointUpdatedAt;
  if (!ticket.identity || data.runId !== ref.id || !data.isPartial ||
      !Number.isFinite(expectedAt) || !Number.isFinite(nextAt)) return "stale";

  return transact(db, async transaction => {
    assertPrivateTicket(ticket);
    const previous = (await transaction.get(ref)).data();
    assertPrivateTicket(ticket);
    if (previous) {
      // A late upload must never reopen a completed attempt, even if a legacy
      // write left both a validation date and a partial flag.
      if (previous.isPartial === false || isSessionValidatedRecord({
        ...previous, isPartial: false, status: previous.status === "en_cours" ? "" : previous.status,
      })) return "completed";
      const storedAt = Number(previous.resumeState?.checkpointUpdatedAt || 0);
      if ((previous.runId && previous.runId !== data.runId) ||
          Number(previous.sessionIndex ?? previous.seanceIndex) !== Number(data.sessionIndex) ||
          (previous.calendarEventId || "") !== (data.calendarEventId || "") ||
          storedAt > expectedAt || storedAt >= nextAt) return "stale";
    } else if (expectedAt > 0) return "stale";

    // Replace resumeState as a unit so migrating a v1 document leaves no draft fields.
    transaction.set(ref, data, { mergeFields: Object.keys(data) });
    return "saved";
  });
}
