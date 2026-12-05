// Only a deadline is stored; no account, token or response data survives reloads.
export const DEFAULT_RETRY_MS = 60_000;
const prefix = 'byl:api-throttled-until:';
const message = 'Trop de requêtes. Attends un instant avant de réessayer.';

export function retryDeadline(value, now = Date.now()) {
  const hint = String(value ?? '').trim();
  if (/^\d+$/.test(hint)) {
    const deadline = now + Math.max(1000, Number(hint) * 1000);
    if (Number.isSafeInteger(deadline)) return deadline;
  } else if (/[a-z]{3}.*GMT$/i.test(hint)) {
    const deadline = Date.parse(hint);
    if (Number.isFinite(deadline)) return Math.max(now + 1000, deadline);
  }
  return now + DEFAULT_RETRY_MS;
}

export function isGlobalThrottle(policy, data, pathname, rateLimit) {
  const hasSharedPolicy = (value) => /(?:^|[,"\s])600-in-15min(?:[";\s,]|$)/i.test(value || '');
  // Analytics has its own cap. A response carrying a non-exhausted global
  // counter alongside that route's 429 must not pause other endpoints.
  if (/^\/api\/analytics(?:\/|$)/.test(pathname)) {
    return hasSharedPolicy(rateLimit) && /(?:^|;)\s*r=0(?:\s*[,;]|\s*$)/.test(rateLimit);
  }
  return hasSharedPolicy(policy) || data?.error === 'too-many-requests';
}

export function reportThrottleError(retryAt, data) {
  return Object.assign(new Error(message), { status: 429, code: 'too-many-requests', data, retryAt });
}

export function createApiCooldown(storage = () => globalThis.window?.localStorage) {
  const memory = new Map();
  function until(origin, now = Date.now()) {
    let saved = 0;
    try { saved = Number(storage()?.getItem(prefix + origin)); } catch {}
    const deadline = Math.max(memory.get(origin) || 0, Number.isSafeInteger(saved) ? saved : 0);
    return deadline > now ? deadline : 0;
  }
  function stopUntil(origin, deadline, now = Date.now()) {
    if (!Number.isSafeInteger(deadline) || deadline <= now) return until(origin, now);
    const next = Math.max(deadline, until(origin, now));
    memory.set(origin, next);
    try { storage()?.setItem(prefix + origin, String(next)); } catch {}
    return next;
  }
  function clearObserved(origin, observed) {
    if (!observed) return;
    if ((memory.get(origin) || 0) <= observed) memory.delete(origin);
    try {
      const saved = Number(storage()?.getItem(prefix + origin));
      if (saved <= observed) storage()?.removeItem(prefix + origin);
    } catch {}
  }
  return { until, stopUntil, clearObserved };
}

// A single GET recovery after a 429; closing the page or switching
// identity cancels it. Never use this helper for actions that write data.
export function scheduleReadRetry(retryAt, callback, {
  now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout,
} = {}) {
  const current = now();
  const deadline = Number.isSafeInteger(retryAt) && retryAt > current
    ? retryAt : current + DEFAULT_RETRY_MS;
  let timer, cancelled = false;
  function arm() {
    timer = setTimer(() => {
      if (cancelled) return;
      if (now() < deadline) return arm();
      callback();
    }, Math.min(2_147_483_647, Math.max(1, deadline - now() + 500)));
  }
  arm();
  return () => { cancelled = true; clearTimer(timer); };
}

export function calendarRetryDelay({ retryAt, attempt = 0, now = Date.now() }) {
  const backoff = Math.min(30_000, 1000 * 2 ** Math.min(5, attempt));
  return Math.min(2_147_483_647, Math.max(backoff, (retryAt || 0) - now));
}

export function calendarPollDelay(started, now = Date.now()) {
  // Normal long polls can reopen promptly. Never spin on premature successes.
  return Math.max(250, 4000 - Math.max(0, now - started));
}
