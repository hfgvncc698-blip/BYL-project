const assert = require("node:assert/strict");
const { test } = require("node:test");
const { canRecordVisitGeo, readLatestOpeningLocation } = require("../backend/utils/latestOpeningLocation");

const at = "2026-12-04T17:11:22.609Z";
const seenAt = "2026-12-04T17:11:20.078Z";
const uid = "demo-one";
function dbOf(records, events = []) {
  const reads = [];
  const ref = path => ({
    collection: name => ref(path + "/" + name),
    doc: name => ref(path + "/" + name),
    where: (field, op, value) => {
      assert.deepEqual([field, op, value], ["visitorId", "==", "uid:" + uid]);
      return ref(path);
    },
    select: (...fields) => { assert.ok(!fields.includes("lat")); return ref(path); },
    limit: () => ref(path),
    get: async () => {
      reads.push(path);
      return { data: () => records[path], docs: events.map(data => ({ data: () => data })) };
    },
  });
  return { collection: name => ref(name), reads };
}
const latestKey = "analytics_latest_openings/" + uid;
const eventKey = "analytics_daily/2026-12-04/events/demo-event";
const pointer = { version: 2, at, day: "2026-12-04", eventId: "demo-event", status: "granted" };
const event = { uid, visitorId: "uid:" + uid, analyticsAllowed: true, locationConsentVersion: 2,
  geoSource: "browser", lat: 43.5, lng: 7, seenAt, geoCapturedAt: seenAt, accuracy: 18 };

test("server requires explicit analytics and location consent, source and fresh measurement", () => {
  const now = Date.parse(at);
  const body = { ...event, locationConsentVersion: 2, geoCapturedAt: now - 1000 };
  assert.equal(canRecordVisitGeo(body, now), true);
  for (const sample of [
    { ...body, locationConsentVersion: undefined }, { ...body, analyticsAllowed: false },
    { ...body, geoSource: "network" }, { ...body, geoCapturedAt: now - 120001 },
  ]) assert.equal(canRecordVisitGeo(sample, now), false);
});

test("returns only latest consented event and not the profile or previous visit", async () => {
  const db = dbOf({ [latestKey]: pointer, [eventKey]: event });
  const result = await readLatestOpeningLocation(db, uid);
  assert.deepEqual(result.visit.position, { lat: 43.5, lng: 7, accuracy: 18, measuredAt: seenAt, city: "", country: "" });
  assert.equal(result.visit.at, seenAt);
  assert.deepEqual(db.reads, [latestKey, eventKey]);
  for (const rejected of [{ ...event, uid: "other" }, { ...event, locationConsentVersion: null }, { ...event, lat: null }]) {
    const db = dbOf({ [latestKey]: pointer, [eventKey]: rejected });
    assert.equal((await readLatestOpeningLocation(db, uid)).visit.position, null);
  }
  const dbRevoked = dbOf({ [latestKey]: { ...pointer, eventId: null, status: "disabled" }, [eventKey]: event });
  assert.equal((await readLatestOpeningLocation(dbRevoked, uid)).visit.geoStatus, "disabled");
  assert.deepEqual(dbRevoked.reads, [latestKey]);
});

test("legacy diagnostic attaches only to an unambiguous visit; never exposes a legacy position", async () => {
  const record = { ["users/" + uid]: { lastVisitAt: at, lastVisitActorUid: uid,
    lastVisitedPath: "/coach-dashboard", lastVisitSource: "pageview-analytics",
    lastVisitTimeZone: "Europe/Paris", location: { lat: 43, lng: 7 } } };
  const entry = { path: "/coach-dashboard", updatedAt: seenAt, geoStatus: "permission_error" };
  const r = await readLatestOpeningLocation(dbOf(record, [entry]), uid);
  assert.deepEqual(r.visit, { at, geoStatus: "permission_error", position: null });
  const ambiguous = await readLatestOpeningLocation(dbOf(record, [entry, entry]), uid);
  assert.deepEqual(ambiguous.visit, { at, geoStatus: "unknown", position: null });
});
