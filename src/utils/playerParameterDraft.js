import { privateSessionVersion } from "./privateSession.js";
import { writeSessionResumeState } from "./sessionResume.js";

// Copy just the edited path. The current session can be a restored draft.
export function copyPlayerExercise(session, mapping) {
  if (!session || !mapping) return null;
  const { sectionKey, index } = mapping;
  const list = Array.isArray(session) ? session : session[sectionKey];
  if (!list?.[index]) return null;
  const next = Array.isArray(list) ? list.slice() : { ...list };
  const exercise = { ...list[index] };
  next[index] = exercise;
  return { exercise, session: Array.isArray(session) ? next : { ...session, [sectionKey]: next } };
}

// Bound local serialization during fast dial input. Remote checkpoints keep
// their own revision, retry and conflict handling.
export function createResumeWriter(key, write = writeSessionResumeState) {
  const version = privateSessionVersion();
  let pending, timer;
  function cancel() {
    clearTimeout(timer);
    timer = pending = undefined;
  }
  function flush() {
    const snapshot = pending;
    cancel();
    if (snapshot && privateSessionVersion() === version) write(key, snapshot);
  }
  return {
    add(snapshot) {
      pending = snapshot;
      timer ??= setTimeout(flush, 120);
    },
    flush, cancel,
  };
}
