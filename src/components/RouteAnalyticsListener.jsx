import { localSessionStorage, tabSessionStorage } from "../utils/privateStorage.js";
// src/components/RouteAnalyticsListener.jsx
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useConsent } from "../consent/ConsentContext";
import { LOCATION_CONSENT_VERSION, readLocationConsent } from "../utils/locationConsent";
import { trackPageView } from "../utils/analytics";
import { GEO_PAGE_LOAD_ID, GEO_PAGE_LOAD_STORAGE_KEY } from "../utils/geolocationSession";

function getGeoFromStorage() {
  try {
    const pageLoadId = localSessionStorage.getItem(GEO_PAGE_LOAD_STORAGE_KEY) || null;
    if (pageLoadId !== GEO_PAGE_LOAD_ID) {
      return { country: null, city: null, lat: null, lng: null, accuracy: null, capturedAt: null, source: null, geoStatus: "pending", pageLoadId };
    }
    return {
      country: localSessionStorage.getItem("BYL_COUNTRY") || null,
      city: localSessionStorage.getItem("BYL_CITY") || null,
      lat: localSessionStorage.getItem("BYL_LAT") || null,
      lng: localSessionStorage.getItem("BYL_LNG") || null,
      accuracy: localSessionStorage.getItem("BYL_GEO_ACCURACY") || null,
      capturedAt: localSessionStorage.getItem("BYL_GEO_UPDATED_AT") || null,
      source: localSessionStorage.getItem("BYL_GEO_SOURCE") || null,
      geoStatus: localSessionStorage.getItem("BYL_GEO_STATUS") || "pending",
      pageLoadId,
    };
  } catch {
    return { country: null, city: null, lat: null, lng: null, accuracy: null, capturedAt: null, source: null, geoStatus: "pending", pageLoadId: null };
  }
}

function hasUsableGeo(geo) {
  const lat = Number(geo?.lat);
  const lng = Number(geo?.lng);
  return (
    geo?.pageLoadId === GEO_PAGE_LOAD_ID &&
    geo?.lat != null && geo?.lat !== "" && geo?.lng != null && geo?.lng !== "" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0)
  );
}

function waitForGeoReady(timeoutMs = 2500) {
  const current = getGeoFromStorage();
  if (hasUsableGeo(current)) return Promise.resolve(current);

  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      window.removeEventListener("BYL_GEO_READY", done);
      resolve(getGeoFromStorage());
    };

    const timer = setTimeout(done, timeoutMs);
    window.addEventListener("BYL_GEO_READY", done, { once: true });
  });
}

export default function RouteAnalyticsListener({ isAnalyticsOn = true, consentLoaded = true, country, city }) {
  const location = useLocation();
  const { user, effectiveRole } = useAuth();
  const { prefs, loaded } = useConsent();
  const allowsLocationAnalytics = loaded && prefs?.analytics === true;
  const locationAnalyticsRef = useRef(false);
  locationAnalyticsRef.current = allowsLocationAnalytics;

  // Permet de relancer l'effet quand la géoloc devient disponible
  const [geoTick, setGeoTick] = useState(0);

  // Empêche les doublons exacts, mais laisse passer une nouvelle visite quand la géoloc arrive.
  const lastKeyRef = useRef(null);
  const authRetryCountRef = useRef(0);
  const authRetryTimerRef = useRef(null);
  const visitRef = useRef(null);
  const navigationKey = `${location.key || ""}:${location.pathname}${location.search || ""}`;
  if (visitRef.current?.navigationKey !== navigationKey) {
    visitRef.current = { navigationKey, id: `${GEO_PAGE_LOAD_ID}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
  }

  useEffect(() => () => {
    if (authRetryTimerRef.current) clearTimeout(authRetryTimerRef.current);
  }, []);

  // ✅ écoute l’event déclenché par useGeolocation quand BYL_COUNTRY/BYL_CITY sont écrits
  useEffect(() => {
    const handler = () => setGeoTick((t) => t + 1);
    window.addEventListener("BYL_GEO_READY", handler);
    window.addEventListener("BYL_CONSENT_UPDATED", handler);
    window.addEventListener("BYL_GEO_STATUS_CHANGED", handler);
    return () => {
      window.removeEventListener("BYL_GEO_READY", handler);
      window.removeEventListener("BYL_CONSENT_UPDATED", handler);
      window.removeEventListener("BYL_GEO_STATUS_CHANGED", handler);
    };
  }, []);

  useEffect(() => {
    const hasAuthenticatedUser = !!user?.uid;
    if (!consentLoaded && !hasAuthenticatedUser) return;
    if (!isAnalyticsOn && !hasAuthenticatedUser) return;

    const preference = readLocationConsent(user?.uid);
    const locationAllowed = isAnalyticsOn && allowsLocationAnalytics && preference === true;
    const geo = locationAllowed ? getGeoFromStorage() : {};
    let geoStatus = "unknown";
    try { geoStatus = tabSessionStorage.getItem("BYL_GEO_STATUS") || "unknown"; } catch { /* optional storage */ }
    const cc = isAnalyticsOn ? country ?? geo.country : null;
    const ct = isAnalyticsOn ? city ?? geo.city : null;
    const lat = isAnalyticsOn ? geo.lat : null;
    const lng = isAnalyticsOn ? geo.lng : null;

    const roleEff = effectiveRole || (user?.role ?? null);
    const uid = user?.uid || "anon";

    // Signature unique: si la geo change (unknown -> Cannes), la key change => on re-track (voulu)
    const key = [
      navigationKey,
      geoStatus,
      preference,
      allowsLocationAnalytics,
      location.pathname,
      location.search || "",
      uid,
      roleEff || "",
      isAnalyticsOn ? "analytics" : "last-seen",
      cc || "",
      ct || "",
      lat || "",
      lng || "",
      geo.geoStatus || "",
      Math.floor(Number(geo.capturedAt || 0) / (5 * 60 * 1000)),
    ].join("|");

    if (lastKeyRef.current === key) return;

    lastKeyRef.current = key;
    // A later GPS measurement is a new observation, not a rewrite of an old place.
    const capturedAt = Number(geo.capturedAt || 0);
    if (capturedAt && visitRef.current.capturedAt && capturedAt !== visitRef.current.capturedAt) {
      visitRef.current.id = `${GEO_PAGE_LOAD_ID}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    if (capturedAt) visitRef.current.capturedAt = capturedAt;
    const visitId = visitRef.current.id;

    (async () => {
      try {
        const readyGeo = locationAllowed ? await waitForGeoReady() : {};
        const currentPreference = readLocationConsent(user?.uid);
        const locationConsent = locationAllowed && locationAnalyticsRef.current && currentPreference === true;
        const finalGeo = locationConsent ? readyGeo : {};
        // Read status after the position wait, including a prompt or an explicit browser failure.
        let currentGeoStatus = geoStatus;
        try { currentGeoStatus = tabSessionStorage.getItem("BYL_GEO_STATUS") || geoStatus; } catch { /* optional storage */ }
        if (visitRef.current.id !== visitId) return;
        const result = await trackPageView({
          visitId,
          user,
          path: `${location.pathname}${location.search || ""}`,
          country: locationConsent ? finalGeo.country ?? cc : null,
          city: locationConsent ? finalGeo.city ?? ct : null,
          lat: locationConsent ? finalGeo.lat ?? lat : null,
          lng: locationConsent ? finalGeo.lng ?? lng : null,
          accuracy: locationConsent ? finalGeo.accuracy ?? geo.accuracy : null,
          geoCapturedAt: locationConsent ? finalGeo.capturedAt ?? geo.capturedAt : null,
          geoSource: locationConsent ? finalGeo.source ?? geo.source : null,
          locationConsentVersion: locationConsent ? LOCATION_CONSENT_VERSION : null,
          canSendLocation: () => locationAnalyticsRef.current && readLocationConsent(user?.uid) === true,
          geoStatus: !locationAnalyticsRef.current ? "analytics_disabled" :
            currentPreference === false ? "disabled" : !locationConsent ? "location_consent_missing" : currentGeoStatus,
          roleEffectif: roleEff,
          analyticsAllowed: !!isAnalyticsOn,
        });
        if (result?.ok) authRetryCountRef.current = 0;
      } catch (e) {
        if (e?.code === "analytics-auth-not-ready" && authRetryCountRef.current < 3) {
          authRetryCountRef.current += 1;
          lastKeyRef.current = null;
          authRetryTimerRef.current = setTimeout(() => setGeoTick((tick) => tick + 1), 1200);
        }
        if (import.meta?.env?.DEV) console.warn("trackPageView error:", e);
      }
    })();
  }, [
    location.pathname,
    location.search,
    location.key,
    navigationKey,
    isAnalyticsOn,
    allowsLocationAnalytics,
    consentLoaded,
    country,
    city,
    user?.uid,
    user?.role,
    effectiveRole,
    geoTick, // ✅ relance quand geo prête
  ]);

  return null;
}
