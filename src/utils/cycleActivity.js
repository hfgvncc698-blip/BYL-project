import { isSessionValidatedRecord } from './sessionCompletion.js';

export const cycleTime = value => {
  const result = typeof value === 'number' ? value : value?.toMillis?.() ?? (value?.seconds != null ? value.seconds * 1000 : Date.parse(value));
  return Number.isFinite(result) && result > 0 ? result : 0;
};

// A checkpoint can also be saved while editing weights before pressing Start.
// Modern checkpoints must therefore carry timer/effort evidence, not just a date.
export function isCycleSessionStarted(record = {}) {
  if (isSessionValidatedRecord(record)) return true;
  const partial = record.isPartial === true || ['en_cours', 'in_progress', 'partial'].includes(String(record.status || '').toLowerCase());
  if (!partial || !cycleTime(record.startedAt)) return false;
  const resume = record.resumeState;
  if (!resume) return true; // Legacy partial records did not include a snapshot.
  return cycleTime(resume.sessionElapsed?.startedAt) > 0 ||
    ['effort', 'rest'].includes(resume.phase) || ['effort', 'rest'].includes(resume.pausedPhase) ||
    (resume.performedSets || []).length > 0;
}

export const cycleSessionTime = record => isCycleSessionStarted(record)
  ? cycleTime(record.startedAt || record.completedAt || record.validatedAt || record.dateEffectuee || record.finishedAt || record.playedAt || record.createdAt)
  : 0;
export const cycleRecords = program => program?._progressSessionsEffectuees || program?.sessionsEffectuees || [];
export const cycleActivity = program => Math.max(
  !Array.isArray(program?._progressSessionsEffectuees) && !Array.isArray(program?.sessionsEffectuees) &&
    Number(program?._done ?? program?.doneCount ?? program?.completedSessions) > 0 ? cycleTime(program?._lastSessionMs) : 0,
  ...cycleRecords(program).filter(isCycleSessionStarted).map(record =>
  isSessionValidatedRecord(record)
    ? cycleTime(record.completedAt || record.validatedAt || record.dateEffectuee || record.finishedAt || record.playedAt || record.startedAt || record.createdAt)
    : cycleTime(record.startedAt)));
