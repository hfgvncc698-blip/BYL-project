import React, { useEffect, useState } from "react";
import { Box, Text, Switch, FormControl, FormLabel, Button, useToast } from "@chakra-ui/react";
import { useConsent } from "../consent/ConsentContext";
import useLocationPreference from "../hooks/useLocationPreference";
import { useTranslation } from "react-i18next";

export default function LocationPreferenceCard({ surfaceProps = {}, mutedText }) {
  const { t } = useTranslation("common", { keyPrefix: "locationPrivacy" });
  const [preference, setPreference] = useLocationPreference();
  const { prefs } = useConsent();
  const analyticsOn = prefs?.analytics === true;
  const enabled = preference === true;
  const [permission, setPermission] = useState("unknown");
  const toast = useToast();
  useEffect(() => {
    let cancelled = false;
    let result;
    const update = () => { if (!cancelled) setPermission(result.state); };
    if (!navigator.geolocation) setPermission("unsupported");
    else navigator.permissions?.query({ name: "geolocation" }).then((value) => {
      if (cancelled) return;
      result = value;
      update();
      result.addEventListener("change", update);
    }).catch(() => {});
    return () => { cancelled = true; result?.removeEventListener("change", update); };
  }, []);
  const issue = !enabled ? null : permission === "unsupported" ? "unsupported"
    : !analyticsOn ? "consent" : permission === "denied" ? "blocked" : null;
  return (
    <Box {...surfaceProps}>
      <FormControl display="flex" alignItems="center" justifyContent="space-between" gap={4}>
        <FormLabel htmlFor="location-preference" fontWeight="600" mb={0}>{t("reminderTitle")}</FormLabel>
        <Switch id="location-preference" size="lg" flexShrink={0} isChecked={enabled}
          aria-describedby={issue ? "location-preference-help" : undefined} onChange={(event) => {
            try { setPreference(event.target.checked); }
            catch { toast({ status: "error", description: t("saveError") }); }
          }} />
      </FormControl>
      {issue && <Text id="location-preference-help" role="status" color={mutedText} fontSize="sm" mt={3}>
        {t(issue)}
      </Text>}
      {enabled && !issue && permission !== "granted" && (
        <Button mt={3} size="sm" onClick={() => window.dispatchEvent(new Event("BYL_GEO_REQUEST"))}>
          {t("retry")}
        </Button>
      )}
    </Box>
  );
}
