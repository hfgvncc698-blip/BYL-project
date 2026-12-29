import { localSessionStorage } from "../utils/privateStorage.js";
import { useSyncExternalStore } from "react";

import { useAuth } from "../AuthContext";
import { LOCATION_CONSENT_EVENT as EVENT, readLocationConsent, storeLocationConsent } from "../utils/locationConsent";
const subscribe = (listener) => {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
};
export default function useLocationPreference() {
  const { user } = useAuth();
  const uid = user?.uid;
  const preference = useSyncExternalStore(subscribe, () => readLocationConsent(uid), () => null);
  const setPreference = (enabled) => {
    // Let the caller report storage failures rather than claim the choice was saved.
    storeLocationConsent(uid, enabled);
    if (!enabled) {
      ["BYL_COUNTRY", "BYL_CITY", "BYL_LAT", "BYL_LNG", "BYL_GEO_ACCURACY", "BYL_GEO_SOURCE", "BYL_GEO_UPDATED_AT", "BYL_GEO_PAGE_LOAD_ID"].forEach((key) => localSessionStorage.removeItem(key));
    } else {
      // Automatic acceptance also flows through here. Keep its native decision.
      if (localSessionStorage.getItem("BYL_GEO_PERMISSION_DECISION_V1") === "denied") {
        localSessionStorage.removeItem("BYL_GEO_PERMISSION_DECISION_V1");
      }
      window.sessionStorage?.removeItem("BYL_GEO_REFUSED_SESSION_V1");
    }
    window.dispatchEvent(new Event(EVENT));
    window.dispatchEvent(new Event("BYL_GEO_READY"));
  };
  return [preference, setPreference];
}
