import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createApiCooldown, isGlobalThrottle, retryDeadline, reportThrottleError,
  calendarRetryDelay, calendarPollDelay,
} from '../src/utils/apiRateLimit.mjs';

test('retry-after supports delay and date; unknown values fall back to a minute', () => {
  const now = Date.parse('2026-12-05T10:27:00Z');
  assert.equal(retryDeadline('723', now), now + 723_000);
  assert.equal(retryDeadline('Sat, 05 Dec 2026 10:40:00 GMT', now), now + 780_000);
  assert.equal(retryDeadline('0', now), now + 1000);
  assert.equal(retryDeadline('not a date', now), now + 60_000);
  assert.equal(retryDeadline('-1', now), now + 60_000);
  assert.equal(retryDeadline(null, now), now + 60_000);
});

test('global API cooldown survives reload and another tab but not a different server', () => {
  const values = new Map();
  const storage = () => ({ getItem: k => values.get(k), setItem: (k,v) => values.set(k,v) });
  const a = createApiCooldown(storage);
  const local = 'http://localhost:5173';
  assert.equal(a.stopUntil(local, 723_500, 500), 723_500);
  const b = createApiCooldown(storage);
  assert.equal(b.until(local, 50_000), 723_500);
  assert.equal(b.until('http://127.0.0.1:5173', 50_000), 0);
  assert.equal(b.stopUntil(local, 80_000, 50_000), 723_500);
  assert.equal(b.until(local, 723_500), 0);
  assert.deepEqual([...values.values()], ['723500']);
});

test('blocked storage keeps in-memory protection and preserves the 429 contract', () => {
  const a = createApiCooldown(() => { throw Error('unavailable'); });
  const local = 'http://localhost:5173';
  a.stopUntil(local, 50_000, 12_000);
  const e = reportThrottleError(a.until(local, 15_000), { error: 'too-many-requests' });
  assert.equal(e.status, 429);
  assert.equal(e.retryAt, 50_000);
  assert.match(e.message, /Trop de requêtes/);
  assert.equal(e.data.error, 'too-many-requests');
});

test('a route-specific analytics cap does not block the rest of the app', () => {
  const data = { error: 'too-many-requests' };
  const policy = '"600-in-15min"; q=600; w=900';
  assert.equal(isGlobalThrottle(policy, data, '/api/clubs/summary'), true);
  assert.equal(isGlobalThrottle(null, data, '/api/clubs/calendar-period'), true);
  assert.equal(isGlobalThrottle(policy, data, '/api/analytics/event', '"600-in-15min"; r=100; t=50'), false);
  assert.equal(isGlobalThrottle(policy, data, '/api/analytics/event', '"600-in-15min"; r=0; t=50'), true);
  assert.equal(isGlobalThrottle(null, { error: 'local-rate-limit' }, '/api/other'), false);
});

test('calendar never retries before the server deadline and does not spin on fast success', () => {
  assert.equal(calendarRetryDelay({ retryAt: 723_500, now: 500 }), 723_000);
  assert.equal(calendarRetryDelay({ retryAt: 723_500, now: 700_000, attempt: 6 }), 30_000);
  assert.equal(calendarRetryDelay({ now: 10_000, attempt: 1 }), 2000);
  assert.equal(calendarPollDelay(1000, 1000), 4000);
  assert.equal(calendarPollDelay(1000, 25_000), 250);
});

test('actual apiFetch sends one request, then blocks repeat calls until Retry-After', async () => {
  const { readFile } = await import('node:fs/promises');
  const sourceUrl = new URL('../src/utils/api.js', import.meta.url);
  // Execute the real transport and coordinator. Stub only the auth and app
  // context so this regression test never connects to Firebase or any account.
  const stubs = {
    './privateSession.js': 'export const privateTicket=()=>({identity:null});export function assertPrivateTicket(){}',
    './browserMetrics': 'export const enabled=false;export function recordMetric(){}',
    './apiBase': 'export const getApiBase=()=>"/api";',
    './authHeaders': 'export const getAuthHeaders=async()=>({});',
  };
  const encoded = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const source = (await readFile(sourceUrl, 'utf8')).replace(/(from\s+)(['"])(\.[^'"]+)\2/g,
    (_, prefix, quote, path) => prefix + JSON.stringify(stubs[path] ? encoded(stubs[path]) : new URL(path, sourceUrl).href));
  const oldFetch = globalThis.fetch;
  const oldNow = Date.now;
  let now = 100_000;
  let requests = 0;
  try {
    Date.now = () => now;
    globalThis.fetch = async () => {
      requests++;
      return requests === 1
        ? new Response(JSON.stringify({error:'too-many-requests'}), {status:429, headers:{'Retry-After':'723','RateLimit-Policy':'"600-in-15min"; q=600; w=900'}})
        : new Response(JSON.stringify({ok:true}));
    };
    const { apiFetch } = await import(encoded(source));
    await assert.rejects(apiFetch('/clubs/summary'), e => e.status === 429 && e.retryAt === 823_000);
    await assert.rejects(apiFetch('/clubs/calendar-period'), e => e.status === 429 && e.retryAt === 823_000);
    await assert.rejects(apiFetch('/clubs/example', {method:'POST'}), e => e.status === 429);
    assert.equal(requests, 1);
    now = 823_001;
    assert.deepEqual(await apiFetch('/clubs/summary'), {ok:true});
    assert.equal(requests, 2);
  } finally {
    globalThis.fetch = oldFetch;
    Date.now = oldNow;
  }
});

test('dashboard retry fires once after the deadline and can be cancelled', async () => {
  const { scheduleReadRetry } = await import('../src/utils/apiRateLimit.mjs');
  let now = 12_000;
  let timer;
  let hits = 0;
  let clears = 0;
  const clock = {
    now: () => now,
    setTimer(fn, delay) { timer = {fn, delay}; return timer; },
    clearTimer() { clears++; },
  };
  scheduleReadRetry(20_000, () => hits++, clock);
  assert.equal(timer.delay, 8500);
  now = 20_500;
  timer.fn();
  assert.equal(hits, 1);
  const cancel = scheduleReadRetry(30_000, () => hits++, clock);
  cancel();
  now = 30_500;
  timer.fn();
  assert.equal(hits, 1);
  assert.equal(clears, 1);
});
