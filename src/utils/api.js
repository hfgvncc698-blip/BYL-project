import { privateTicket, assertPrivateTicket } from "./privateSession.js";
// src/utils/api.js
import { enabled as metricsEnabled, recordMetric } from './browserMetrics';
import { getApiBase } from './apiBase';
import { getAuthHeaders } from './authHeaders';
import { createRequestCoordinator } from './requestCoordinator.js';
import { createApiCooldown, isGlobalThrottle, reportThrottleError, retryDeadline } from './apiRateLimit.mjs';
const API_BASE = getApiBase();
const requests = createRequestCoordinator();
const cooldown = createApiCooldown();

export async function apiFetch(path, { json = true, timeoutMs = 20000, retryThrottledRead = false, ...opts } = {}) {
  const ticket = privateTicket();
  const url = path.startsWith('http') ? path :
              path.startsWith('/api/') ? `${API_BASE}${path.slice(4)}` : // évite /api/api
              `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;

  const origin = globalThis.location?.origin || "http://localhost";
  const destination = new URL(url, origin);
  const apiOrigin = new URL(API_BASE, origin).origin;
  const isAppApi = destination.origin === apiOrigin && /^\/api(?:\/|$)/.test(destination.pathname);
  // An explicit recovery GET still goes through the server limiter.
  const recovery = retryThrottledRead === true && String(opts.method || 'GET').toUpperCase() === 'GET';
  const observedDeadline = isAppApi ? cooldown.until(apiOrigin) : 0;
  const ensureAvailable = () => {
    const deadline = isAppApi ? cooldown.until(apiOrigin) : 0;
    if (deadline && !recovery) throw reportThrottleError(deadline, { error: 'too-many-requests' });
  };
  ensureAvailable();

  const headers = new Headers(opts.headers || {});
  if (json && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (!headers.has('Authorization')) {
    const authHeaders = await getAuthHeaders();
    Object.entries(authHeaders).forEach(([key, value]) => headers.set(key, value));
  }

  if (headers.has('Authorization') && !ticket.identity) throw Object.assign(new Error('private-session-unconfirmed'), {code:'private-session-unconfirmed'});

  const activity = metricsEnabled && ((path === '/coach-offers' || path === '/coach-offers?view=summary') ? 'offers'
    : path === '/programs/dashboard-templates' ? 'dashboard-templates'
    : path === '/programs/client-list-summary' ? 'client-list-summary'
    : path === '/programs/dashboard-client-programs' ? 'dashboard-client-programs' : null);
  const run = async () => {
    assertPrivateTicket(ticket);
    if (activity) recordMetric(activity, 'http');
    ensureAvailable();
    const result = await performRequest(url, headers, opts, timeoutMs, isAppApi ? { apiOrigin, pathname: destination.pathname } : null);
    assertPrivateTicket(ticket);
    if (recovery && isAppApi) cooldown.clearObserved(apiOrigin, observedDeadline);
    return result;
  };
  const method = String(opts.method || 'GET').toUpperCase();
  // These listing POSTs only read scoped page data.
  // They do not constitute a mutation barrier for unrelated GET requests.
  if (method==='POST' && ['/programs/client-list-summary','/programs/dashboard-client-programs','/clubs/calendar-participants'].includes(path.split('?')[0]))return run();
  if (!['GET', 'HEAD'].includes(method)) return requests.mutate(run);
  // A caller-owned AbortSignal has independent cancellation semantics.
  // Include authentication and every request option to keep scopes isolated.
  const key = !opts.signal && !opts.body
    ? JSON.stringify([url, [...headers.entries()].sort(), timeoutMs, recovery,
        Object.entries(opts).filter(([name]) => name !== 'headers').sort(([a], [b]) => a.localeCompare(b))])
    : null;
  const result = await requests.read(key, run, activity ? () => recordMetric(activity, 'joined') : undefined);
  // Callers may enrich their JSON locally; don't share mutable response data.
  return typeof structuredClone === 'function' ? structuredClone(result) : JSON.parse(JSON.stringify(result));
}

async function performRequest(url, headers, opts, timeoutMs, target) {
  const externalSignal = opts.signal;
  const timeoutController = !externalSignal && timeoutMs > 0 ? new AbortController() : null;
  let timeoutId;
  let didTimeout = false;
  if (timeoutController) {
    timeoutId = setTimeout(() => {
      didTimeout = true;
      timeoutController.abort();
    }, timeoutMs);
  }

  let res;
  let data = null;
  try {
    res = await fetch(url, {
      credentials: 'include',
      ...opts,
      // Authenticated responses must not enter the browser HTTP disk cache.
      cache: headers.has('Authorization') ? 'no-store' : opts.cache,
      headers,
      signal: externalSignal || timeoutController?.signal,
    });
    try {
      data = await res.json();
    } catch (cause) {
      // Empty/non-JSON responses remain supported, but a body that times out
      // must not become a false successful response after headers arrived.
      if (cause?.name === 'AbortError' || didTimeout) throw cause;
    }
  } catch (cause) {
    if (cause?.name === "AbortError" && didTimeout) {
      const err = new Error("Le serveur met trop de temps à répondre. Réessaie dans un instant.");
      err.code = "api-timeout";
      err.cause = cause;
      err.url = url;
      throw err;
    }
    if (cause?.name === "AbortError") throw cause;
    const err = new Error(
      import.meta.env.DEV
        ? "API locale indisponible. Lance le backend avec npm run dev:api, puis réessaie."
        : "Connexion API impossible. Réessaie dans un instant."
    );
    err.cause = cause;
    err.url = url;
    throw err;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
  if (res.status === 429) {
    let deadline = retryDeadline(res.headers.get('Retry-After'));
    if (target && isGlobalThrottle(res.headers.get('RateLimit-Policy'), data, target.pathname, res.headers.get('RateLimit'))) {
      deadline = cooldown.stopUntil(target.apiOrigin, deadline);
    }
    const error = reportThrottleError(deadline, data);
    error.url = url;
    throw error;
  }
  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    err.status = res.status; err.data = data; err.url = url;
    throw err;
  }
  return data ?? {};
}
