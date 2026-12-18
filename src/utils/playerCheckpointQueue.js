import { getRemoteCheckpointDelay } from './sessionResume.js';
import { privateTicket, assertPrivateTicket } from './privateSession.js';

// At most one transaction and one (replaceable) pending snapshot per player.
export function createCheckpointQueue(send, onConflict, expectedAt = 0) {
  const ticket = privateTicket();
  let pending, timer, inFlight, previous;
  let due = Infinity, retryAt = 0, lastSaved = 0, closed = false, failures = 0;

  function schedule() {
    clearTimeout(timer);
    if (!closed && pending && !inFlight && globalThis.navigator?.onLine !== false) {
      timer = setTimeout(flush, Math.max(0, Math.max(due, retryAt) - Date.now()));
    }
  }

  function flush() {
    clearTimeout(timer);
    if (closed || !pending || globalThis.navigator?.onLine === false) return;
    if (inFlight) { due = 0; return; }
    try { assertPrivateTicket(ticket); } catch { close(); return; }
    // Keep revisions increasing across devices with slightly different clocks.
    const snapshot = { ...pending, checkpointUpdatedAt: Math.max(expectedAt + 1, pending.checkpointUpdatedAt) };
    pending = null;
    due = Infinity;
    inFlight = Promise.resolve().then(async () => {
      assertPrivateTicket(ticket);
      const result = await send(snapshot, expectedAt);
      assertPrivateTicket(ticket);
      if (result !== 'saved') {
        if (!closed) onConflict(result);
        close();
        return;
      }
      lastSaved = Date.now();
      expectedAt = snapshot.checkpointUpdatedAt;
      retryAt = failures = 0;
    }).catch(() => {
      if (closed) return;
      pending ||= snapshot;
      retryAt = Date.now() + Math.min(30000, 3000 * 2 ** failures++);
      due = Math.min(due, retryAt);
    }).finally(() => {
      inFlight = null;
      schedule();
    });
    return inFlight;
  }

  function close() {
    closed = true;
    clearTimeout(timer);
    pending = null;
  }

  return {
    add(snapshot, state) {
      if (closed) return;
      pending = snapshot;
      const now = Date.now();
      due = Math.min(due, now + getRemoteCheckpointDelay(previous, state, lastSaved, now));
      previous = state;
      schedule();
    },
    flush, close,
    // Leaving while a previous transaction is still pending must not discard
    // the most recent set. Only one final send, with no background retries.
    async finish() {
      if (inFlight) await inFlight;
      flush();
      close();
    },
  };
}
