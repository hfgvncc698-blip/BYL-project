const VERSION = 2;

function canRecordVisitGeo(body, now = Date.now()) {
  if (body?.analyticsAllowed !== true || body?.locationConsentVersion !== VERSION) return false;
  // A consented opening without a measurement still has a useful diagnostic.
  if (body.lat == null && body.lng == null) return true;
  const measuredAt = Number(body.geoCapturedAt);
  return body.geoSource === "browser" && Number.isFinite(measuredAt) &&
    measuredAt >= now - 120000 && measuredAt <= now + 30000;
}

function safeIso(value) {
  const d = value?.toDate?.() || new Date(value || NaN);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

function validCoordinates(event) {
  return Number.isFinite(event?.lat) && Number.isFinite(event?.lng) &&
    Math.abs(event.lat) <= 90 && Math.abs(event.lng) <= 180 &&
    (event.lat !== 0 || event.lng !== 0);
}

const legacyReasons = new Set(["browser_denied", "remembered_denied", "permission_error", "timeout",
  "unavailable", "unsupported", "disabled", "denied", "analytics_disabled", "prompt", "pending", "requesting", "error", "checking", "renewal_required"]);

async function readLegacyDiagnostic(db, uid) {
  const profile = await db.collection("users").doc(uid).get();
  const data = profile.data() || {};
  const at = safeIso(data.lastVisitAt);
  if (!at) return null;
  const visit = { at, geoStatus: "unknown", position: null };
  if (data.lastVisitActorUid !== uid) return visit;
  if (data.lastVisitSource === "pageview-last-seen") return { ...visit, geoStatus: "analytics_disabled" };
  if (data.lastVisitSource !== "pageview-analytics" || !data.lastVisitedPath) return visit;
  let day;
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en", {
      timeZone: data.lastVisitTimeZone || "Europe/Paris",
      year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(new Date(at)).map(({ type, value }) => [type, value]));
    day = `${parts.year}-${parts.month}-${parts.day}`;
  } catch { return visit; }
  const timestamp = Date.parse(at);
  const recent = await db.collection("analytics_daily").doc(day).collection("events")
    .where("visitorId", "==", `uid:${uid}`)
    .select("path", "updatedAt", "seenAt", "geoStatus").limit(200).get();
  const matches = recent.docs.map(doc => doc.data()).filter(event => {
    const delta = timestamp - Date.parse(safeIso(event.updatedAt || event.seenAt));
    return event.path === data.lastVisitedPath && delta >= 0 && delta <= 5000;
  });
  // An old city or a nearby but ambiguous visit does not establish a cause.
  if (recent.docs.length === 200 || matches.length !== 1) return visit;
  const status = matches[0].geoStatus;
  return { ...visit, geoStatus: legacyReasons.has(status) ? status : status === "granted" ? "legacy_consent_unverified" : "unknown" };
}

async function readLatestOpeningLocation(db, uid) {
  const last = (await db.collection("analytics_latest_openings").doc(uid).get()).data();
  if (!last) return { visit: await readLegacyDiagnostic(db, uid) };
  const at = safeIso(last.at);
  if (!at) return { visit: null };
  const base = { at, geoStatus: "unknown", position: null };
  if (last.version !== VERSION) return { visit: base };
  const geoStatus = typeof last.status === "string" ? last.status : "unknown";
  const visit = { ...base, geoStatus };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(last.day || "") || !/^[a-zA-Z0-9_-]{1,120}$/.test(last.eventId || "")) return { visit };
  const snapshot = await db.collection("analytics_daily").doc(last.day).collection("events").doc(last.eventId).get();
  const e = snapshot.data() || {};
  if (e.uid !== uid || e.visitorId !== `uid:${uid}` || e.analyticsAllowed !== true ||
      e.locationConsentVersion !== VERSION || e.geoSource !== "browser" || !validCoordinates(e)) return { visit };
  const measuredAt = safeIso(e.geoCapturedAt);
  if (!measuredAt) return { visit };
  return { visit: { at: safeIso(e.seenAt) || at, geoStatus: "granted", position: {
    lat: e.lat, lng: e.lng, measuredAt,
    accuracy: Number.isFinite(e.accuracy) && e.accuracy >= 0 ? e.accuracy : null,
    city: typeof e.city === "string" && e.city !== "unknown" ? e.city : "",
    country: typeof e.country === "string" && e.country !== "UN" ? e.country : "",
  } } };
}

module.exports = { canRecordVisitGeo, readLatestOpeningLocation };
