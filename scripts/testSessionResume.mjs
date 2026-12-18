import assert from "node:assert/strict";
import {
  buildFrozenElapsedState,
  findLatestRemoteSessionResumeRecord,
  resolveSessionAttempt,
  getRemoteCheckpointDelay,
  getSessionResumeStorageKey,
  readSessionResumeState,
  selectLatestSessionResumeState,
  writeSessionResumeState,
} from "../src/utils/sessionResume.js";

const memory = new Map();
const storage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: (key) => memory.delete(key),
};

const storageKey = getSessionResumeStorageKey({
  clientId: "client-1",
  programId: "program-1",
  sessionIndex: 2,
});
writeSessionResumeState(storageKey, { exerciseIndex: 3, currentSet: 2 }, storage);
assert.deepEqual(
  (({ exerciseIndex, currentSet }) => ({ exerciseIndex, currentSet }))(
    readSessionResumeState(storageKey, storage)
  ),
  { exerciseIndex: 3, currentSet: 2 }
);

const remote = { checkpointUpdatedAt: 200, exerciseIndex: 4 };
const local = { updatedAt: 100, exerciseIndex: 1 };
assert.equal(selectLatestSessionResumeState(local, remote), remote);
assert.equal(selectLatestSessionResumeState({ ...local, updatedAt: 300 }, remote).exerciseIndex, 1);

const latest = findLatestRemoteSessionResumeRecord(
  [
    { id: "completed", sessionIndex: 2, pourcentageTermine: 100, updatedAt: 200 },
    {
      id: "old-partial",
      sessionIndex: 2,
      pourcentageTermine: 20,
      isPartial: true,
      resumeState: { checkpointUpdatedAt: 100 },
    },
    {
      id: "new-partial",
      sessionIndex: 2,
      pourcentageTermine: 40,
      status: "en_cours",
      resumeState: { checkpointUpdatedAt: 300 },
    },
  ],
  2
);
assert.equal(latest?.id, "new-partial");

assert.deepEqual(buildFrozenElapsedState(45, 100_000), {
  startedAt: 55_000,
  stoppedAt: 100_000,
});

const checkpointState = {
  exIndex: 1,
  currentSet: 2,
  phase: "rest",
  isPaused: false,
  performanceDraftRevision: 4,
  sessionObj: {},
};
assert.equal(getRemoteCheckpointDelay(null, checkpointState, 99_000, 100_000), 450);
assert.equal(getRemoteCheckpointDelay(checkpointState, checkpointState, 99_000, 100_000), 14_000);

console.log("Cross-device session resume tests passed.");

const partial = { sessionIndex: 2, id: "run", isPartial: true, pourcentageTermine: 45,
  resumeState: { checkpointUpdatedAt: 300 } };
const done = { sessionIndex: 2, id: "run", status: "validée", validatedAt: 400 };
const oldLocal = { runId: "run", checkpointUpdatedAt: 900 };
assert.equal(resolveSessionAttempt([done], 2, "", oldLocal).local, null);
assert.equal(resolveSessionAttempt([{ ...partial, id: "older" }, done], 2).remote, null);
assert.equal(resolveSessionAttempt([partial, { ...done, sessionIndex: 3 }], 2).remote, partial);
const planned = { ...partial, id: "calendar_a", calendarEventId: "a" };
assert.equal(resolveSessionAttempt([planned], 2, "b").remote, null);
assert.equal(resolveSessionAttempt([planned], 2, "a").remote, planned);
assert.equal(resolveSessionAttempt([planned], 2).remote, planned);
assert.equal(resolveSessionAttempt([{ ...done, calendarEventId: "a" }], 2, "a").finished, true);
assert.equal(resolveSessionAttempt([{ ...partial, validatedAt: 400 }], 2).remote, null);
assert.equal(resolveSessionAttempt([done], 2, "", {runId:"new",checkpointUpdatedAt:500}).local.runId, "new");

// Exercise the actual player effects with a freshly opened, empty device.
const { readFileSync } = await import('node:fs');
const { runInNewContext } = await import('node:vm');
const { encodeCheckpoint, decodeCheckpoint } = await import('../src/utils/playerCheckpoint.js');
const { getRestoredCountdownSeconds } = await import('../src/utils/sessionResume.js');
const source = readFileSync(new URL('../src/components/SessionPlayer.jsx', import.meta.url), 'utf8');
const effect = marker => {
  const start = source.lastIndexOf('  useEffect(() => {', source.indexOf(marker));
  const end = source.indexOf(']);', source.indexOf('\n  }, [', start));
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end + 3);
};
const layout = [{ sets: 1 }, { sets: 4 }];
const snapshot = {
  runId: 'attempt', checkpointUpdatedAt: 200000, phase: 'rest', currentSet: 3, exerciseIndex: 1,
  sessionElapsed: buildFrozenElapsedState(87, 200000), restTimer: { seconds: 17 },
  performanceDrafts: [['1-3', { kg: 22 }]], performedSets: [['1-2', { reps: 12 }]],
  sessionDraft: { exercises: layout },
};
const restored = {};
const ref = () => ({current: null});
const mock = {
  useEffect: fn => fn(), clientId: 'fixture', flat: layout, sessionObj: {}, sessionResumeStorageKey: 'fixture',
  resumeAppliedRef: ref(), pendingTimerResumeRef: ref(), performanceDraftsRef: ref(), performedSetsRef: ref(),
  activeRestPerformanceRef: ref(), completionStartedAtRef: ref(), activeTimingExerciseIndexRef: ref(),
  exerciseTimingStartedAtRef: ref(), autoStartNextRef: ref(), autoStartDelayRef: ref(), pausedPhaseRef: ref(),
  remoteResumeResult: { key: 'fixture', loaded: true, state: decodeCheckpoint(encodeCheckpoint(snapshot)) },
  flattenSession: draft => ({flat: draft.exercises}), buildChainInfo: () => ({}), FIELD_MAP: {series:'sets'},
  getFieldValue: (ex, key) => ex[key], setSessionObj() {}, setFlat() {}, setMapIdx() {}, refreshPerformanceDrafts() {},
  setResumeReady: value => { mock.resumeReady = value; }, setCurrentSet: value => { mock.currentSet = value; },
  setExIndex: value => { mock.exIndex = value; }, setIsPaused: value => { restored.paused = value; },
  setPhase: value => { restored.phase = value; }, durSecRef: ref(), getRestoredCountdownSeconds,
  sessionElapsedTimer: { restore: value => { restored.elapsed = (value.stoppedAt - value.startedAt) / 1000; } },
  effortTimer: { reset() {} }, effortElapsedTimer: { reset() {} },
  restTimer: { reset: value => { restored.rest = value; }, start: assert.fail },
};
runInNewContext(effect('const storedResume = clientId'), mock);
runInNewContext(effect('const resume = pendingTimerResumeRef.current'), mock);
assert.equal(mock.exIndex, 1);
assert.equal(mock.currentSet, 3);
assert.equal(mock.performanceDraftsRef.current.get('1-3').kg, 22);
assert.equal(mock.performedSetsRef.current.get('1-2').reps, 12);
assert.deepEqual(restored, { paused: true, phase: 'rest', elapsed: 87, rest: 17 });
console.log('PASS player hydration on a fresh device with paused rest, elapsed time, sets and weights');
