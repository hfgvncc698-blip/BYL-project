export const LOCATION_CONSENT_VERSION = 2;
const KEY = "BYL_LOCATION_CONSENT_V2";
export const LOCATION_CONSENT_EVENT = "BYL_LOCATION_PREFERENCE_CHANGED";

export function readLocationConsent(uid) {
  if (!uid) return null;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) || "null");
    return saved?.uid === uid && typeof saved.enabled === "boolean" ? saved.enabled : null;
  } catch { return null; }
}

export function storeLocationConsent(uid, enabled) {
  if (!uid || typeof enabled !== "boolean") throw new Error("Missing consent context");
  window.localStorage.setItem(KEY, JSON.stringify({ uid, enabled }));
}
