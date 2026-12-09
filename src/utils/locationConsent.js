export const LOCATION_CONSENT_VERSION = 2;
const KEY = "BYL_LOCATION_CONSENT_V2";
export const LOCATION_CONSENT_EVENT = "BYL_LOCATION_PREFERENCE_CHANGED";
const DISMISSED_KEY = "BYL_LOCATION_OFFER_DISMISSED_V1";

export function isLocationOfferDismissed(sessionKey) {
  try { return window.sessionStorage.getItem(DISMISSED_KEY) === sessionKey; }
  catch { return false; }
}

export function dismissLocationOffer(sessionKey) {
  try { window.sessionStorage.setItem(DISMISSED_KEY, sessionKey); }
  catch { /* The component still dismisses it in memory. */ }
}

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
