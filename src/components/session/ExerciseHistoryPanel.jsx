import React, { useState } from "react";
import { Badge, Box, Button, Heading, HStack, IconButton, Text, Tooltip, useColorModeValue, VStack } from "@chakra-ui/react";
import { ChevronDownIcon } from "@chakra-ui/icons";
import { useTranslation } from "react-i18next";
import { getHistoryMainLine } from "../../utils/playerHistoryFormat";

export default function ExerciseHistoryPanel({
  historyItems,
  currentSessionSets = [],
  loading,
  language,
  textMute,
}) {
  const { t } = useTranslation("common");
  const panelBg = useColorModeValue("white", "gray.800");
  const border = useColorModeValue("gray.200", "gray.700");
  const [Details, setDetails] = useState(null);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const toggleTracking = async () => {
    setTrackingOpen(!trackingOpen);
    if (trackingOpen || Details) return;
    setFailed(false);
    try {
      const module = await import("./ExerciseHistoryDetails.jsx");
      setDetails(() => module.default);
    } catch {
      setTrackingOpen(false);
      setFailed(true);
    }
  };
  const prItem = historyItems.find((item) => item.rank === 1) || null;
  const prSnapshot = prItem?.snapshot || null;
  const prMainLine = prSnapshot ? getHistoryMainLine(prSnapshot, t) : "";
  const trackingSummary = loading
    ? t("common.loading", "Chargement...")
    : historyItems.length === 0
      ? t("sessionPlayer.noExerciseHistory", "Aucun historique pour cet exercice.")
      : prMainLine
        ? t("sessionPlayer.trackingSummaryPr", "PR : {{value}}", { value: prMainLine })
        : t("sessionPlayer.historyCount", "{{count}} entrée(s)", { count: historyItems.length });

  return (
    <Box
      bg={panelBg}
      border="1px solid"
      borderColor={border}
      borderRadius={{ base: "20px", md: "2xl" }}
      p={{ base: 3, md: 4 }}
      w="full"
      minW={0}
    >
      <HStack justify="space-between" align="center" spacing={3}>
        <VStack align="start" spacing={0} minW={0}>
          <HStack spacing={2}>
            <Heading size="sm" letterSpacing="0">
              {t("sessionPlayer.exerciseTracking", "Suivi")}
            </Heading>
            <Badge borderRadius="full" px={2}>
              {historyItems.length}
            </Badge>
          </HStack>
          <Text fontSize="xs" color={textMute} fontWeight="600" noOfLines={1}>
            {trackingSummary}
          </Text>
        </VStack>
        <Tooltip
          label={trackingOpen
            ? t("sessionPlayer.closeTracking", "Fermer")
            : t("sessionPlayer.openTracking", "Ouvrir")}
          hasArrow
        >
          <IconButton
            size="sm"
            variant="ghost"
            borderRadius="full"
            minH="44px" minW="44px"
            aria-label={trackingOpen
              ? t("sessionPlayer.closeTracking", "Fermer")
              : t("sessionPlayer.openTracking", "Ouvrir")}
            icon={<ChevronDownIcon boxSize={5} transform={trackingOpen ? "rotate(180deg)" : "none"} transition="transform .18s ease" />}
            aria-expanded={trackingOpen}
            onClick={toggleTracking}
          />
        </Tooltip>
      </HStack>

      {failed && (
        <Button size="sm" variant="outline" mt={2} onClick={toggleTracking}>
          {t("common.retry", "Réessayer")}
        </Button>
      )}
      {trackingOpen && !Details && <Text role="status">{t("common.loading", "Chargement...")}</Text>}
      {Details && (
        <Details open={trackingOpen} historyItems={historyItems} currentSessionSets={currentSessionSets}
          loading={loading} language={language} textMute={textMute} prSnapshot={prSnapshot} prMainLine={prMainLine} />
      )}
    </Box>
  );
}
