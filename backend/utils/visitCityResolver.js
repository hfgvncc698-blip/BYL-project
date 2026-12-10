// Bounded, identity-free cache. No coordinates are written to disk.
function createCityResolver(lookup, { now = Date.now, pause = ms => new Promise(resolve => setTimeout(resolve, ms)), maxEntries = 500, maxPending = 8, deadlineMs = 4000 } = {}) {
  const cache = new Map();
  let tail = Promise.resolve(), pending = 0, lastStart = -Infinity;
  const withinDeadline = promise => {
    let timer;
    return Promise.race([promise, new Promise(resolve => { timer = setTimeout(() => resolve(null), deadlineMs); })])
      .finally(() => clearTimeout(timer));
  };
  return async ({ lat, lng }) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (!lat && !lng)) return null;
    const key = `${lat},${lng}`;
    const existing = cache.get(key);
    if (existing && existing.expires > now()) return withinDeadline(existing.promise);
    if (pending >= maxPending) return null;
    pending++;
    const entry = { expires: Infinity, promise: null };
    const task = tail.then(async () => {
      await pause(Math.max(0, 1000 - (now() - lastStart)));
      lastStart = now();
      try {
        const result = await lookup({ lat, lng });
        if (!result?.city || !result?.country) return null;
        return { city: String(result.city).trim().slice(0, 120), country: String(result.country).toUpperCase().slice(0, 2), provider: result.provider || 'configured' };
      } catch { return null; }
    });
    entry.promise = task.then(result => { entry.expires = now() + (result ? 86400000 : 30000); return result; }).finally(() => { pending--; });
    tail = entry.promise.then(() => undefined);
    if (cache.size >= maxEntries) cache.delete(cache.keys().next().value);
    cache.set(key, entry);
    return withinDeadline(entry.promise);
  };
}

function canResolveRecordedCity(event) {
  return event?.analyticsAllowed === true && event.locationConsentVersion === 2 &&
    typeof event.uid === 'string' && event.uid.length > 0 && event.visitorId === `uid:${event.uid}` &&
    event.geoSource === 'browser' && event.geoStatus === 'granted' &&
    Number.isFinite(event.lat) && Number.isFinite(event.lng) &&
    Math.abs(event.lat) <= 90 && Math.abs(event.lng) <= 180 && (event.lat !== 0 || event.lng !== 0);
}
const millis = value => value?.toMillis?.() ?? new Date(value).getTime();
async function enrichRecordedCity(db, ref, expected, resolve) {
  if (!canResolveRecordedCity(expected)) return null;
  const result = await resolve({ lat: expected.lat, lng: expected.lng });
  if (!result) return null;
  return db.runTransaction(async tx => {
    const current = (await tx.get(ref)).data();
    if (!canResolveRecordedCity(current) || current.uid !== expected.uid || current.lat !== expected.lat ||
        current.lng !== expected.lng || millis(current.geoCapturedAt) !== millis(expected.geoCapturedAt)) return null;
    // Never replace a previously established city or alter visit timestamps/counts.
    if (current.city && current.city !== 'unknown' && current.country && current.country !== 'UN') return { city: current.city, country: current.country };
    tx.set(ref, { city: result.city, country: result.country, reverseGeocodingProvider: result.provider }, { merge: true });
    return result;
  });
}
module.exports = { createCityResolver, canResolveRecordedCity, enrichRecordedCity };
