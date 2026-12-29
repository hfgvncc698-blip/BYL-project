import { localSessionStorage, tabSessionStorage } from "../utils/privateStorage.js";
// src/hooks/useGeolocation.js
import { useState, useEffect, useRef } from "react";
import { GEO_PAGE_LOAD_ID, GEO_PAGE_LOAD_STORAGE_KEY } from "../utils/geolocationSession";

export const GEO_PERMISSION_DECISION_KEY = "BYL_GEO_PERMISSION_DECISION_V1";
// Scoped to this document. Reloading the app must recheck the native permission
// even when Firebase restores the very same sign-in.
const handledSessions = new Set();
const GEO_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const GEO_MOVEMENT_THRESHOLD_METERS = 250;

const distanceMeters = (a, b) => {
  if (!a || !b) return Infinity;
  const toRad = (value) => (Number(value) * Math.PI) / 180;
  const earthRadius = 6371e3;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const deltaLat = toRad(Number(b.lat) - Number(a.lat));
  const deltaLng = toRad(Number(b.lng) - Number(a.lng));
  const h = Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
  const clamped = Math.min(1, Math.max(0, h));
  return earthRadius * 2 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
};

const writeStoredGeoDecision = (decision) => {
  if (decision !== "granted" && decision !== "denied") return;
  try {
    localSessionStorage.setItem(GEO_PERMISSION_DECISION_KEY, decision);
  } catch {
    // Le navigateur reste l'autorité si le stockage local est indisponible.
  }
};

/**
 * useGeolocation({
 *   uid: string|null,
 *   enabled: boolean,
 *   watch: boolean,
 *   options?: GeolocationPositionOptions,
 *   saveUserLocation: boolean, // compat: l'écriture se fait désormais côté API analytics
 *   saveAnalytics: boolean      // met en cache la geo pour l'appel API analytics
 * })
 */
export default function useGeolocation({
  enabled = true,
  rememberedConsent = false,
  sessionKey = "anonymous",
  disabledReason = "disabled",
  watch = false,
  options,
  saveAnalytics = false,
} = {}) {
  const [state, setState] = useState({
    status: "idle", // idle | requesting | granted | denied | unsupported
    position: null, // {lat,lng,accuracy,timestamp,source}
    error: null,
  });

  const watchIdRef = useRef(null);
  const autoRequestAttemptedRef = useRef(false);
  const lastPublishedGeoRef = useRef(null);
  const [retryAttempt, setRetryAttempt] = useState(0);
  // Resolve even the unsupported case after mount, so React's initial
  // effect replay cannot start and then immediately invalidate a GPS request.
  const [browserPermission, setBrowserPermission] = useState("checking");
  const manualRequest = useRef(null);
  const retryPermission = () => {
    if (!enabled || browserPermission === "denied") return;
    manualRequest.current = sessionKey;
    setRetryAttempt(value => value + 1);
  };
  useEffect(() => {
    window.addEventListener?.("BYL_GEO_REQUEST", retryPermission);
    return () => window.removeEventListener?.("BYL_GEO_REQUEST", retryPermission);
  }, [enabled, browserPermission, sessionKey]);

  const permissionAccess = browserPermission === "checking" ? "checking" :
    browserPermission === "denied" ? "denied" :
    "available";

  useEffect(() => {
    // Record observable evidence, never infer a click on the native prompt.
    const status = !enabled ? disabledReason
      : permissionAccess === 'checking' ? 'checking'
      : browserPermission === 'denied' ? 'browser_denied'
      : state.permissionRenewalRequired ? (state.status === 'denied' ? 'remembered_denied' : 'prompt')
      : state.requestFailed ? 'permission_error'
      : permissionAccess === 'denied' ? 'remembered_denied'
      : state.error?.message === 'Timeout' ? 'timeout'
      : state.error?.message === 'Position unavailable' ? 'unavailable'
      : state.status === 'denied' ? (permissionAccess === 'denied' ? 'remembered_denied' : 'permission_error')
      : state.status === 'granted' ? 'granted'
      : state.status === 'idle' ? 'prompt' : state.status;
    try {
      tabSessionStorage.setItem('BYL_GEO_STATUS', status);
      window.dispatchEvent(new Event('BYL_GEO_STATUS_CHANGED'));
    } catch { /* optional storage */ }
  }, [enabled, disabledReason, state.status, state.error, state.requestFailed, state.permissionRenewalRequired, browserPermission, permissionAccess]);

  const isUsablePosition = (lat, lng) =>
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0);

  const clearCachedGeo = () => {
    lastPublishedGeoRef.current = null;
    try {
      ["BYL_COUNTRY", "BYL_CITY", "BYL_LAT", "BYL_LNG", "BYL_GEO_ACCURACY", "BYL_GEO_SOURCE", "BYL_GEO_UPDATED_AT", GEO_PAGE_LOAD_STORAGE_KEY].forEach((key) => {
        localSessionStorage.removeItem(key);
      });
    } catch {
      // ignore
    }
  };

  const publishGeoStatus = (status, notify = true) => {
    try {
      localSessionStorage.setItem("BYL_GEO_STATUS", status);
      localSessionStorage.setItem(GEO_PAGE_LOAD_STORAGE_KEY, GEO_PAGE_LOAD_ID);
      if (notify) window.dispatchEvent(new Event("BYL_GEO_READY"));
    } catch { /* storage is optional */ }
  };

  // Helper: écrit localStorage + déclenche event pour RouteAnalyticsListener
  const writeGeoToStorageAndNotify = ({ country, city, lat, lng, accuracy, timestamp, source = "browser" }) => {
    let changed = false;
    try {
      const prevC = localSessionStorage.getItem("BYL_COUNTRY");
      const prevCity = localSessionStorage.getItem("BYL_CITY");
      const prevLat = localSessionStorage.getItem("BYL_LAT");
      const prevLng = localSessionStorage.getItem("BYL_LNG");
      if (!country) localSessionStorage.removeItem("BYL_COUNTRY");
      if (!city) localSessionStorage.removeItem("BYL_CITY");

      if (country && prevC !== country) {
        localSessionStorage.setItem("BYL_COUNTRY", country);
        changed = true;
      }
      if (city && prevCity !== city) {
        localSessionStorage.setItem("BYL_CITY", city);
        changed = true;
      }
      if (Number.isFinite(Number(lat)) && prevLat !== String(lat)) {
        localSessionStorage.setItem("BYL_LAT", String(lat));
        changed = true;
      }
      if (Number.isFinite(Number(lng)) && prevLng !== String(lng)) {
        localSessionStorage.setItem("BYL_LNG", String(lng));
        changed = true;
      }
      if (Number.isFinite(Number(accuracy))) {
        localSessionStorage.setItem("BYL_GEO_ACCURACY", String(accuracy));
      }
      localSessionStorage.setItem("BYL_GEO_SOURCE", source);
      localSessionStorage.setItem("BYL_GEO_UPDATED_AT", String(timestamp || Date.now()));
      localSessionStorage.setItem(GEO_PAGE_LOAD_STORAGE_KEY, GEO_PAGE_LOAD_ID);
    } catch {
      // ignore
    }

    // ✅ notify même si identique: utile si listener n'avait pas encore monté
    try {
      window.dispatchEvent(new Event("BYL_GEO_READY"));
    } catch {
      // ignore
    }

    return changed;
  };

  useEffect(() => {
    if (!enabled) {
      manualRequest.current = null;
      setBrowserPermission("checking");
      return undefined;
    }
    if (!navigator.permissions?.query) {
      setBrowserPermission("unsupported");
      return undefined;
    }
    let permissionStatus = null;
    let cancelled = false;

    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (cancelled) return;
        permissionStatus = status;
        let previous;
        const syncPermission = () => {
          if (cancelled) return;
          if (status.state === "granted") writeStoredGeoDecision("granted");
          const next = status.state || "prompt";
          // Preserve the initial GPS callback when the user accepts. Re-evaluate
          // only a revoked grant or a grant received while waiting for a retry.
          if ((previous === "granted" && next === "prompt") ||
              (previous === "prompt" && next === "granted" && !autoRequestAttemptedRef.current)) {
            setRetryAttempt(value => value + 1);
          }
          previous = next;
          setBrowserPermission(next);
        };
        syncPermission();
        status.onchange = syncPermission;
      })
      .catch(() => { if (!cancelled) setBrowserPermission("unsupported"); });

    return () => {
      cancelled = true;
      if (permissionStatus) permissionStatus.onchange = null;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !saveAnalytics) clearCachedGeo();
    if (!enabled) return;

    if (!("geolocation" in navigator)) {
      publishGeoStatus("unsupported");
      setState({
        status: "unsupported",
        position: null,
        error: new Error("Geolocation not supported"),
      });
      return;
    }

    // Une nouvelle ouverture ne doit jamais recycler une ancienne position.
    // En revanche, les changements d'identité ou de permission de cette même
    // ouverture ne doivent pas effacer une mesure qui vient d'être obtenue.
    try {
      if (localSessionStorage.getItem(GEO_PAGE_LOAD_STORAGE_KEY) !== GEO_PAGE_LOAD_ID) {
        clearCachedGeo();
      }
    } catch {
      clearCachedGeo();
    }
    if (saveAnalytics) publishGeoStatus("pending", false);

    if (permissionAccess === "checking") return;
    const manual = manualRequest.current === sessionKey;
    manualRequest.current = null;
    if (permissionAccess === "denied") {
      handledSessions.add(sessionKey);
      writeStoredGeoDecision("denied");
      clearCachedGeo();
      publishGeoStatus("browser_denied");
      setState({
        status: "denied",
        position: null,
        error: new Error("Permission denied"),
      });
      return;
    }

    // "prompt" means the browser can ask again, even after a past grant.
    // Without Permissions API we cannot detect expiry. Preserve a known grant
    // unless a more recent native refusal superseded it.
    if (!manual && browserPermission !== "granted") {
      const decision = localSessionStorage.getItem(GEO_PERMISSION_DECISION_KEY);
      const refused = decision === "denied";
      const unknownGrant = browserPermission === "unsupported" && !refused &&
        (rememberedConsent || decision === "granted");
      if (handledSessions.has(sessionKey) || unknownGrant || (sessionKey === "anonymous" && refused)) {
        clearCachedGeo();
        publishGeoStatus(refused ? "remembered_denied" : "prompt");
        setState({ status: refused ? "denied" : "idle", position: null, error: null, permissionRenewalRequired: true });
        return;
      }
    }

    if (autoRequestAttemptedRef.current && !watch) return;
    autoRequestAttemptedRef.current = true;
    handledSessions.add(sessionKey);

    let active = true;
    let requestDenied = false;

    const success = async (pos) => {
      if (!active || requestDenied) return;
      const base = {
        lat: Number(pos.coords.latitude),
        lng: Number(pos.coords.longitude),
        accuracy: pos.coords.accuracy,
        timestamp: pos.timestamp || Date.now(),
        source: "browser",
      };

      if (!isUsablePosition(base.lat, base.lng)) {
        setState({
          status: "unavailable",
          position: null,
          error: new Error("Position géographique invalide"),
        });
        return;
      }
      writeStoredGeoDecision("granted");
      publishGeoStatus("granted", false);
      setState({ status: "granted", position: base, error: null, requestSessionKey: sessionKey });

      // L'écriture Firestore se fait côté backend via /api/analytics/pageview.
      if (saveAnalytics) {
        const lastPublished = lastPublishedGeoRef.current;
        const elapsed = Date.now() - Number(lastPublished?.publishedAt || 0);
        if (
          lastPublished &&
          lastPublished.geocoded &&
          elapsed < GEO_REFRESH_INTERVAL_MS &&
          distanceMeters(lastPublished, base) < GEO_MOVEMENT_THRESHOLD_METERS
        ) {
          return;
        }
        // Publish the actual measurement before any network lookup of its city.
        writeGeoToStorageAndNotify({ country: null, city: null, ...base });
        lastPublishedGeoRef.current = { ...base, publishedAt: Date.now(), geocoded: true };
      }
    };

    const fail = (err) => {
      if (!active) return;
      const readable =
        err?.code === 1
          ? "Permission denied"
          : err?.code === 2
          ? "Position unavailable"
          : err?.code === 3
          ? "Timeout"
          : err?.message || "Unknown geolocation error";

      if (err?.code === 1) {
        requestDenied = true;
        writeStoredGeoDecision("denied");
        clearCachedGeo();
      }
      publishGeoStatus(err?.code === 1 ? "permission_error" : err?.code === 2 ? "unavailable" : err?.code === 3 ? "timeout" : "error");
      setState({ status: err?.code === 1 ? "denied" : "idle", position: null, error: new Error(readable), requestFailed: err?.code === 1 });
    };

    const geoOptions = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
      ...(options || {}),
    };

    setState({ status: "requesting", position: null, error: null });

    if (watch) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        success,
        fail,
        geoOptions
      );
    } else {
      navigator.geolocation.getCurrentPosition(success, fail, geoOptions);
    }

    return () => {
      active = false;
      autoRequestAttemptedRef.current = false;
      if (watch && watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [enabled, sessionKey, watch, saveAnalytics, permissionAccess, retryAttempt, JSON.stringify(options ?? {})]);

  const refresh = async () => {
    if (!enabled || permissionAccess !== "available" || !("geolocation" in navigator)) return;

    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const base = {
          lat: Number(p.coords.latitude),
          lng: Number(p.coords.longitude),
          accuracy: p.coords.accuracy,
          timestamp: p.timestamp || Date.now(),
          source: "browser",
        };

        if (!isUsablePosition(base.lat, base.lng)) {
          setState({
            status: "denied",
            position: null,
            error: new Error("Position géographique invalide"),
          });
          return;
        }

        writeStoredGeoDecision("granted");
        setState({ status: "granted", position: base, error: null, requestSessionKey: sessionKey });

        if (saveAnalytics) writeGeoToStorageAndNotify({ country: null, city: null, ...base });
      },
      (err) => {
        if (err?.code === 1) {
          writeStoredGeoDecision("denied");
        }
        setState({ status: "denied", position: null, error: err });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return { ...state, refresh, retryPermission, permissionBlocked: browserPermission === "denied", permissionRenewalRequired: !!state.permissionRenewalRequired };
}
