import React, { useEffect, useState } from "react";
import { Alert, Box, Button, HStack, Heading, Spinner, Stack, Text } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../AuthContext";
import { getApiBase } from "../../utils/apiBase";
import { getAuthHeaders } from "../../utils/authHeaders";
import { getVisitLocationDisplay } from "../../utils/geoVisitDisplay";

export function useLastOpeningLocation(uid) {
  const { user, isAdmin, loading } = useAuth();
  const [request, setRequest] = useState({ uid: null, owner: null, state: "loading" });
  useEffect(() => {
    if (!uid || loading) return;
    if (!user?.uid || !isAdmin) {
      setRequest({ uid, owner: user?.uid, state: "error" });
      return;
    }
    const controller = new AbortController();
    const owner = user.uid;
    setRequest({ uid, owner, state: "loading" });
    (async () => {
      try {
        const headers = await getAuthHeaders();
        if (controller.signal.aborted) return;
        const response = await fetch(`${getApiBase()}/analytics/admin/last-opening/${encodeURIComponent(uid)}`, {
          headers, signal: controller.signal, cache: "no-store",
        });
        if (!response.ok) throw new Error("opening-unavailable");
        const data = await response.json();
        if (!controller.signal.aborted) setRequest({ uid, owner, state: "ready", visit: data.visit });
      } catch {
        if (!controller.signal.aborted) setRequest({ uid, owner, state: "error" });
      }
    })();
    return () => controller.abort();
  }, [uid, user?.uid, isAdmin, loading]);
  return !loading && isAdmin && request.uid === uid && request.owner === user?.uid
    ? request : { state: "loading" };
}

export function LastOpeningDetails({ result, title, action }) {
  const { t, i18n } = useTranslation("common");
  const { visit, state } = result;
  const position = visit?.position;
  const formatDate = value => new Intl.DateTimeFormat(i18n.language, { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
  const display = visit && getVisitLocationDisplay({ ...position, geoStatus: visit.geoStatus });
  return (
    <Stack spacing={2} minW={0} aria-live="polite">
      <HStack justify="space-between" flexWrap="wrap" spacing={3}>
        <Heading size="sm">{title || t("locationPrivacy.lastOpening", "Dernière visite")}</Heading>
        {action}
      </HStack>
      {state === "loading" && <HStack><Spinner size="sm" /><Text>{t("common.loading", "Chargement…")}</Text></HStack>}
      {state === "error" && <Alert status="warning" borderRadius="md">{t("locationPrivacy.openingError", "Impossible de vérifier la position de la dernière visite.")}</Alert>}
      {state === "ready" && !visit && <Text>{t("locationPrivacy.openingMissing", "Aucune date de visite enregistrée.")}</Text>}
      {state === "ready" && visit && (
        <Box>
          <Text fontWeight="semibold">{formatDate(visit.at)}</Text>
          <Text fontSize="sm">{position ? display.label : t("locationPrivacy.openingWithoutPosition", "Position non disponible")}</Text>
          {position && <Text fontSize="sm">{t("locationPrivacy.measuredAt", "Mesurée le {{date}}", { date: formatDate(position.measuredAt) })}{position.accuracy !== null ? ` · ± ${Math.round(position.accuracy)} m` : ""}</Text>}
          {!position && <Text fontSize="sm" opacity={0.85}>{display.detail}</Text>}
        </Box>
      )}
    </Stack>
  );
}

export function LastOpeningMapButton({ onClick }) {
  const { t } = useTranslation("common");
  return <Button onClick={onClick} variant="outline" whiteSpace="normal" minH="44px" h="auto" py={2} maxW="full">{t("locationPrivacy.openRecentVisit", "Voir la dernière visite sur la carte")}</Button>;
}
