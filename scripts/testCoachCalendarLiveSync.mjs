import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = fs.readFileSync('src/components/CoachDashboard.jsx', 'utf8');
const start = source.indexOf('  useEffect(() => {', source.indexOf('  const refreshDashboardData ='));
const endMarker = '  },[source,fetchData,effectiveCoachUid,hasSportAccess]);';
const end = source.indexOf(endMarker, start);
assert.ok(start > 0 && end > start);
const listeners = new Map(), timers = new Map(), intervals = new Map(), watchers = {};
let cleanup, sequence = 0, removed = 0, refreshes = 0, templateCallback, templateError;
let stale = false, templateUnavailable = false, purges = 0;
const target = { addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) };
const watch = kind => (scope, callbacks) => {
  assert.equal(scope, 'coach-dashboard'); watchers[kind] = callbacks;
  return () => removed++;
};
const context = {
  hasSportAccess: true,
  onCoachProgramChange: callback => {
    watchers.progression = callback;
    return () => { delete watchers.progression; };
  },
  useEffect: fn => { cleanup = fn(); }, effectiveCoachUid: 'coach-test', effectiveClubId: 'club-test', db: {},
  window: target, document: { ...target, visibilityState: 'visible' },
  source: { roots: { watch: watch('roots') }, calendar: { watch: watch('calendar') },
    appointments: id => { assert.equal(id, 'club-test'); return { watch: watch('appointments') }; },
    templatesChanged: () => true, purge: () => purges++ },
  doc: (_, collection, id) => { assert.equal(collection, 'coachPageTemplateRevisions'); assert.equal(id, 'coach-test'); return {}; },
  coachConfirmedSnapshot: (_, callback, error) => { templateCallback = callback; templateError = error; return () => removed++; },
  setTimeout: fn => { timers.set(++sequence, fn); return sequence; }, clearTimeout: id => timers.delete(id),
  setInterval: (fn, ms) => { assert.equal(ms, 300000); intervals.set(++sequence, fn); return sequence; }, clearInterval: id => intervals.delete(id),
  fetchData: () => { refreshes++; }, dashboardLoadSeqRef: { current: 0 },
  dashboardDataMemoryCache: { clear() {} }, invalidateOfferCredits: () => {},
  setViewStale: value => { stale = value; }, setTemplateSyncUnavailable: value => { templateUnavailable = value; },
  buildQuickDashboardClients: rows => rows,
};
for (const name of ['setClients','setSessions','setProgrammesBase','setAssignedCounts','setAssignedClientsMap','setNutritionRows','setNutritionFeedbackRows','setSelectedEvent','setSelectedClient','setLoadingData']) context[name] = () => {};
vm.runInNewContext(source.slice(start, end + endMarker.length), context);
const flush = () => { const jobs = [...timers.values()]; timers.clear(); jobs.forEach(fn => fn()); };
assert.equal(refreshes, 1, 'initial reconciliation');
assert.equal(typeof watchers.progression, 'function');
watchers.roots.changed({ docs: [] }, []);
watchers.calendar.changed({}, [], []);
watchers.appointments.changed();
assert.equal(timers.size, 1, 'source changes coalesce');
flush(); assert.equal(refreshes, 2);
context.document.visibilityState = 'hidden'; listeners.get('visibilitychange')(); flush(); assert.equal(refreshes, 2);
context.document.visibilityState = 'visible'; listeners.get('visibilitychange')(); flush(); assert.equal(refreshes, 3);
listeners.get('focus')(); listeners.get('online')(); flush(); assert.equal(refreshes, 4);
listeners.get('offline')(); assert.equal(stale, true);
templateCallback({ metadata: { fromCache: true }, data: () => ({ revision: 1 }) });
assert.equal(timers.size, 0, 'cached template hint does not refresh');
templateCallback({ metadata: { hasPendingWrites: true }, data: () => ({ revision: 1 }) });
assert.equal(timers.size, 0, 'pending template hint does not refresh');
templateCallback({ metadata: {}, data: () => ({ revision: 1 }) }); flush(); assert.equal(refreshes, 5);
templateError(); assert.equal(templateUnavailable, true); assert.equal(purges, 0, 'optional hint denial is not admission denial');
watchers.calendar.error(); assert.equal(purges, 1, 'calendar denial purges private data');
listeners.get('focus')(); assert.equal(timers.size, 1);
cleanup();
assert.equal(watchers.progression, undefined, 'programme subscription detached');
assert.equal(removed, 4); assert.equal(listeners.size, 0); assert.equal(timers.size, 0); assert.equal(intervals.size, 0);
console.log('Coach calendar: scoped source subscriptions, coalescing, foreground reconciliation, confirmed template hints, denial and cleanup passed.');
