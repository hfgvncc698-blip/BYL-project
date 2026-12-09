// src/components/GeolocationBootstrap.jsx
import React, { useState, useEffect } from "react";
import { Box, Button, Flex, Text, useColorModeValue, useToast } from "@chakra-ui/react";
import useGeolocation from "../hooks/useGeolocation";
import { auth } from "../firebaseConfig";
import { claimGeolocationHelp } from "../utils/geolocationSession";
import { isLocationOfferDismissed, dismissLocationOffer } from "../utils/locationConsent";
import { useAuth } from "../AuthContext";
import { useConsent } from "../consent/ConsentContext";
import useLocationPreference from "../hooks/useLocationPreference";
import useLocationSettingsReport from "../hooks/useLocationSettingsReport";
import { useTranslation } from "react-i18next";

export default function GeolocationBootstrap() {
  const { t } = useTranslation("common", { keyPrefix: "locationPrivacy" });
  const { user, loading } = useAuth();
  const { prefs, loaded } = useConsent();
  const [locationPreference, setLocationPreference] = useLocationPreference();
  const toast = useToast();
  const [dismissedConsentSession, setDismissedConsentSession] = useState(null);
  const [helpSession, setHelpSession] = useState(null);
  const [showReactivationHelp, setShowReactivationHelp] = useState(false);
  const sessionKey = user?.uid
    ? `${user.uid}:${auth.currentUser?.metadata?.lastSignInTime || "restoring"}`
    : "anonymous";
  const background = useColorModeValue("white", "gray.800");

  const analyticsOn = loaded && prefs?.analytics === true;
  useLocationSettingsReport(loading ? null : user?.uid, locationPreference, analyticsOn);
  const locationOn = !loading && !!user?.uid && analyticsOn && locationPreference === true;

  const { permissionBlocked } = useGeolocation({
    // ✅ On demande la géoloc uniquement si consentement analytics = true
    enabled: locationOn,
    sessionKey,
    disabledReason: !analyticsOn ? "analytics_disabled" : locationPreference === false ? "disabled" : "location_consent_missing",

    // A one-shot reading on opening, never continuous location tracking.
    watch: false,

    // La position est publiée pour RouteAnalyticsListener, qui gère l'identité.
    saveAnalytics: locationOn,
  });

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

  const needsConsent = !loading && !!user?.uid && analyticsOn && locationPreference === null;
  const showConsent = needsConsent && dismissedConsentSession !== sessionKey && !isLocationOfferDismissed(sessionKey);
  const showBlocked = locationOn && permissionBlocked && helpSession === sessionKey;
  if (!showConsent && !showBlocked) return null;

  const dismiss = () => {
    if (showConsent) {
      setDismissedConsentSession(sessionKey);
      dismissLocationOffer(sessionKey);
    }
    else setHelpSession(null);
  };

  return (
    <Box position="fixed" bottom="calc(90px + env(safe-area-inset-bottom, 0px))"
      right={{ base: "12px", md: "24px" }} left={{ base: "12px", md: "auto" }}
      maxW="420px" maxH="50dvh" overflowY="auto" zIndex="toast" bg={background}
      borderWidth="1px" borderRadius="xl" boxShadow="lg" p={4} role="region" aria-label={t("title")}>
      <Text fontWeight="600">{t(showConsent ? "reminderTitle" : "blocked")}</Text>
      <Text fontSize="sm" mt={2}>
        {showConsent ? `${t("description")} ${t("reminderBody")}` : `${t("reminderBody")} ${t("browserSettings")}`}
      </Text>
      {showConsent && <Text fontSize="sm" mt={2}>{t("adminPurpose", { defaultValue: "Si vous l’autorisez, Boost Your Life enregistre une mesure ponctuelle à l’ouverture pour situer la visite dans sa carte d’administration. Refuser ne bloque aucune fonctionnalité." })}</Text>}
      {permissionBlocked && showReactivationHelp && (
        <Box id="location-reactivation-help" mt={3} p={3} borderWidth="1px" borderRadius="md">
          <Text fontSize="sm">{t("reactivateSteps")}</Text>
        </Box>
      )}
      <Flex gap={2} mt={3} wrap="wrap">
        {showConsent && <Button minH="44px" onClick={() => {
          try { setLocationPreference(true); }
          catch { toast({ status: "error", description: t("saveError") }); }
        }}>{t("activate")}</Button>}
        {permissionBlocked && (
          <Button minH="44px" aria-expanded={showReactivationHelp} aria-controls="location-reactivation-help"
            onClick={() => setShowReactivationHelp((visible) => !visible)}>{t("reactivateHelp")}</Button>
        )}
        <Button minH="44px" variant="ghost" onClick={dismiss}>{t("later")}</Button>
      </Flex>
    </Box>
  );
}
