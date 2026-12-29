// Native browser permission is the only location prompt.
import React, { useEffect, useState } from "react";
import { Box, Button, Flex, Text, useColorModeValue } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";
import { claimGeolocationHelp } from "../utils/geolocationSession";
import useGeolocation from "../hooks/useGeolocation";
import { auth } from "../firebaseConfig";
import { readLocationConsent } from "../utils/locationConsent";
import { useAuth } from "../AuthContext";
import { useConsent } from "../consent/ConsentContext";
import useLocationPreference from "../hooks/useLocationPreference";
import useLocationSettingsReport from "../hooks/useLocationSettingsReport";

export default function GeolocationBootstrap() {
  const { t } = useTranslation("common", { keyPrefix: "locationPrivacy" });
  const background = useColorModeValue("white", "gray.800");
  const [helpSession, setHelpSession] = useState(null);
  const [showReactivationHelp, setShowReactivationHelp] = useState(false);
  const { user, loading } = useAuth();
  const { prefs, loaded } = useConsent();
  const [locationPreference, setLocationPreference] = useLocationPreference();
  // Wait for the matching authenticated identity, avoiding a second request
  // when Firebase finishes restoring its login metadata.
  const signInTime = auth.currentUser?.uid === user?.uid
    ? auth.currentUser?.metadata?.lastSignInTime : null;
  const sessionKey = user?.uid && signInTime ? `${user.uid}:${signInTime}` : null;
  const analyticsOn = loaded && prefs?.analytics === true;
  useLocationSettingsReport(loading ? null : user?.uid, locationPreference, analyticsOn);
  // A manual switch-off in settings is distinct from refusing the native prompt.
  const locationOn = !loading && !!sessionKey && analyticsOn && locationPreference !== false;
  const { status, requestSessionKey, permissionBlocked } = useGeolocation({
    enabled: locationOn,
    rememberedConsent: locationPreference === true,
    sessionKey,
    disabledReason: !analyticsOn ? "analytics_disabled" : locationPreference === false ? "disabled" : "location_consent_missing",
    watch: false,
    saveAnalytics: locationOn,
  });

  useEffect(() => {
    // Never attribute a late result from another account/login to this account,
    // nor override an explicit opt-out made while a native prompt was open.
    if (!locationOn || status !== "granted" || requestSessionKey !== sessionKey ||
        locationPreference !== null || readLocationConsent(user.uid) !== null) return;
    try { setLocationPreference(true); }
    catch { /* No analytics publication without a stored per-account consent. */ }
  }, [locationOn, status, requestSessionKey, sessionKey, locationPreference, user?.uid, setLocationPreference]);

  useEffect(() => {
    if (!locationOn || !permissionBlocked) {
      setHelpSession(null);
      return;
    }
    if (claimGeolocationHelp(sessionKey)) {
      setHelpSession(sessionKey);
      setShowReactivationHelp(false);
    }
  }, [locationOn, permissionBlocked, sessionKey]);

  if (!locationOn || !permissionBlocked || helpSession !== sessionKey) return null;

  return (
    <Box position="fixed" bottom="calc(90px + env(safe-area-inset-bottom, 0px))"
      right={{ base: "12px", md: "24px" }} left={{ base: "12px", md: "auto" }}
      maxW="420px" maxH="50dvh" overflowY="auto" zIndex="toast" bg={background}
      borderWidth="1px" borderRadius="xl" boxShadow="lg" p={4} role="region" aria-label={t("title")}>
      <Text fontWeight="600">{t("blocked")}</Text>
      <Text fontSize="sm" mt={2}>
        {`${t("reminderBody")} ${t("browserSettings")}`}
      </Text>
      {permissionBlocked && showReactivationHelp && (
        <Box id="location-reactivation-help" mt={3} p={3} borderWidth="1px" borderRadius="md">
          <Text fontSize="sm">{t("reactivateSteps")}</Text>
        </Box>
      )}
      <Flex gap={2} mt={3} wrap="wrap">
        {permissionBlocked && (
          <Button minH="44px" aria-expanded={showReactivationHelp} aria-controls="location-reactivation-help"
            onClick={() => setShowReactivationHelp((visible) => !visible)}>{t("reactivateHelp")}</Button>
        )}
        <Button minH="44px" variant="ghost" onClick={() => setHelpSession(null)}>{t("later")}</Button>
      </Flex>
    </Box>
  );
}
