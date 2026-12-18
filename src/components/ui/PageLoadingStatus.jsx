import React from "react";
import { PalmLoading } from "./AppLoading";
import { Box, Text } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";

// Keep cached content usable and stationary while the server confirms it.
export function RefreshPalm({ label }) {
  return (
    <Box role="status" aria-label={label} pointerEvents="none" position="fixed"
      bottom="calc(104px + env(safe-area-inset-bottom, 0px))" left="50%"
      transform="translateX(-50%)" zIndex="sticky" bg="surfaceStrong" borderRadius="full"
      boxShadow="soft" p={2} style={{ "--byl-palm-size": "36px" }}>
      <PalmLoading />
    </Box>
  );
}

export default function PageLoadingStatus({ state, stale = false }) {
  const { t } = useTranslation();
  return <>
    {state.debug && <Box as="output" data-testid="page-loading-timing" display="block" fontSize="xs" p={2}>{JSON.stringify(state)}</Box>}
    {!stale && ["loading", "refreshing"].includes(state.status) && (
      <RefreshPalm label={t("common.loading", "Chargement…")} />
    )}
    {state.hasCache && state.status === "error" && <Text role="status" fontSize="sm" color="textMuted" py={2}>
      {t("dashboard.refresh_failed", "Actualisation impossible. Les dernières données enregistrées restent affichées.")}
    </Text>}
  </>;
}
