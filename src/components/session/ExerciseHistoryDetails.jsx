import React, { useEffect, useState } from "react";
import {
  Badge, Box, Button, HStack, Table, Tbody, Td, Text, Th, Thead, Tr, VStack, useColorModeValue,
} from "@chakra-ui/react";
import { ChevronDownIcon } from "@chakra-ui/icons";
import { useTranslation } from "react-i18next";
import {
  formatHistoryNumber, getBestStrengthSet, getHistoryFieldLabel, getHistoryMainLine,
  getOneRmPercentForReps, localizeHistorySessionTitle,
} from "../../utils/playerHistoryFormat";

function formatHistoryDate(date, language = "fr") {
  if (!(date instanceof Date)) return "";
  try {
    return new Intl.DateTimeFormat(language || "fr", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

const RM_DISPLAY_REPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25];

const roundToHalfKg = (value) => Math.round((Number(value) || 0) * 2) / 2;

function getRmEstimateRows(snapshot = {}) {
  const best = getBestStrengthSet(snapshot);
  if (!best?.estimatedOneRepMax) return [];
  return RM_DISPLAY_REPS.map((reps) => {
    const percent = getOneRmPercentForReps(reps);
    const charge = best.estimatedOneRepMax * (percent / 100);
    return {
      reps,
      percent,
      chargeKg: roundToHalfKg(charge),
    };
  });
}

function getHistoryColumns(snapshots = [], t) {
  const sets = snapshots.flatMap((snapshot) => Array.isArray(snapshot?.sets) ? snapshot.sets : []);
  const preferredLabels = [
    "Répétitions",
    "Charge (kg)",
    "Durée (min:sec)",
    "Repos (min:sec)",
    "Distance",
    "Vitesse",
    "Inclinaison (%)",
    "Objectif Calories",
    "Intensité",
    "Tempo",
  ];
  const seen = new Set();
  const labels = [];

  preferredLabels.forEach((label) => {
    if (sets.some((set) => set?.values?.[label])) {
      seen.add(label);
      labels.push(label);
    }
  });

  sets.forEach((set) => {
    Object.keys(set?.values || {}).forEach((label) => {
      if (seen.has(label)) return;
      seen.add(label);
      labels.push(label);
    });
  });

  return labels.map((label) => ({
    key: label,
    label: getHistoryFieldLabel(label, t),
    render: (set) => set?.values?.[label]?.display || "",
  }));
}

export default function ExerciseHistoryDetails({
  open, historyItems, currentSessionSets, loading, language, textMute, prSnapshot, prMainLine,
}) {
  const { t } = useTranslation("common");
  const rowBg = useColorModeValue("gray.50", "whiteAlpha.100");
  const expandedBg = useColorModeValue("gray.50", "whiteAlpha.50");
  const border = useColorModeValue("gray.200", "gray.700");
  const inProgressBorder = useColorModeValue("blue.200", "blue.600");
  const inProgressBg = useColorModeValue("blue.50", "whiteAlpha.100");
  const [expandedId, setExpandedId] = useState("");
  const [activeView, setActiveView] = useState("history");
  const [showAllHistory, setShowAllHistory] = useState(false);
  const historyListId = React.useId();
  useEffect(() => {
    setExpandedId(currentSessionSets.length > 0 ? "current-session" : historyItems[0]?.id || "");
  }, [currentSessionSets.length, historyItems?.[0]?.id]);

  if (!open) return null;
  const currentColumns = getHistoryColumns([{ sets: currentSessionSets }], t);
  const prRmRows = getRmEstimateRows(prSnapshot || {});
  const prBaseSet = getBestStrengthSet(prSnapshot || {})?.set || null;
  return (
    <>
      <HStack spacing={2} mt={3} mb={3}>
        <Button
          size="sm"
          flex="1"
          borderRadius="12px"
          variant={activeView === "history" ? "solid" : "outline"}
          colorScheme={activeView === "history" ? "blue" : "gray"}
          onClick={() => setActiveView("history")}
        >
          {t("sessionPlayer.history", "Historique")}
        </Button>
        <Button
          size="sm"
          flex="1"
          borderRadius="12px"
          variant={activeView === "rm" ? "solid" : "outline"}
          colorScheme={activeView === "rm" ? "blue" : "gray"}
          onClick={() => setActiveView("rm")}
        >
          {t("sessionPlayer.rmTab", "RM")}
        </Button>
      </HStack>

      {loading ? (
        <Text fontSize="sm" color={textMute}>
          {t("common.loading", "Chargement...")}
        </Text>
      ) : activeView === "rm" ? (
        prRmRows.length > 0 ? (
          <Box border="1px solid" borderColor={border} borderRadius="16px" overflow="hidden">
            <HStack justify="space-between" px={3} py={2.5} bg={rowBg} spacing={3}>
              <VStack align="start" spacing={0} minW={0}>
                <Text fontSize="xs" fontWeight="600">
                  {t("sessionPlayer.rmEstimates", "Estimations RM")}
                </Text>
                <Text fontSize="xs" color={textMute} fontWeight="600" noOfLines={1}>
                  {prMainLine || t("sessionPlayer.personalRecord", "PR")}
                </Text>
              </VStack>
              {prBaseSet && (
                <Badge colorScheme="green" borderRadius="full" px={2}>
                  {t("sessionPlayer.weightXReps", "{{weight}} kg x {{reps}}", {
                    weight: formatHistoryNumber(prBaseSet.chargeKg),
                    reps: formatHistoryNumber(prBaseSet.reps, 0),
                  })}
                </Badge>
              )}
            </HStack>
            <Table
              size="sm"
              w="full"
              tableLayout="fixed"
              sx={{
                "th, td": {
                  fontSize: "10px",
                  px: 3,
                  py: 1.15,
                  whiteSpace: "nowrap",
                },
              }}
            >
              <Thead>
                <Tr>
                  <Th w="28%">{t("sessionPlayer.rmColumn", "RM")}</Th>
                  <Th w="42%" isNumeric>{t("sessionPlayer.load", "Charge")}</Th>
                  <Th w="30%" isNumeric>{t("sessionPlayer.percentOneRm", "% 1RM")}</Th>
                </Tr>
              </Thead>
              <Tbody>
                {prRmRows.map((row) => (
                  <Tr key={row.reps} bg={row.reps === 1 ? rowBg : "transparent"}>
                    <Td fontWeight="600">{row.reps}RM</Td>
                    <Td isNumeric fontWeight="600">{formatHistoryNumber(row.chargeKg)} kg</Td>
                    <Td isNumeric color={textMute}>{formatHistoryNumber(row.percent, 1)}%</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        ) : (
          <Text fontSize="sm" color={textMute}>
            {t("sessionPlayer.noRmEstimate", "Aucune estimation RM disponible pour ce PR.")}
          </Text>
        )
      ) : historyItems.length === 0 && currentSessionSets.length === 0 ? (
        <Text fontSize="sm" color={textMute}>
          {t("sessionPlayer.noExerciseHistory", "Aucun historique pour cet exercice.")}
        </Text>
      ) : (
        <VStack align="stretch" spacing={2}>
          {currentSessionSets.length > 0 && (
            <Box
              border="1px solid"
              borderColor={inProgressBorder}
              borderRadius="16px"
              overflow="hidden"
            >
              <Button
                variant="ghost"
                w="full"
                h="auto"
                minH="48px"
                px={3}
                py={2.5}
                borderRadius="0"
                bg={inProgressBg}
                justifyContent="space-between"
                rightIcon={(
                  <ChevronDownIcon
                    transform={expandedId === "current-session" ? "rotate(180deg)" : "none"}
                    transition="transform .18s ease"
                  />
                )}
                onClick={() => setExpandedId(
                  expandedId === "current-session" ? "" : "current-session"
                )}
              >
                <VStack align="start" spacing={0} minW={0}>
                  <HStack spacing={2} minW={0}>
                    <Text fontWeight="600" fontSize="sm" noOfLines={1}>
                      {t("sessionPlayer.currentSessionHistory", "Série en cours")}
                    </Text>
                    <Badge colorScheme="orange" borderRadius="full" flexShrink={0}>
                      {t("sessionPlayer.inProgress", "En cours")}
                    </Badge>
                  </HStack>
                  <Text fontSize="xs" color={textMute}>
                    {formatHistoryDate(new Date(), language)}
                  </Text>
                </VStack>
              </Button>

              {expandedId === "current-session" && (
                <Box bg={expandedBg} px={3} py={3}>
                  {currentColumns.length > 0 && (
                    <Box>
                      <Table
                        size="sm"
                        w="full"
                        tableLayout="fixed"
                        sx={{
                          "th, td": {
                            fontSize: "10px",
                            px: 1,
                            py: 1.25,
                            whiteSpace: "normal",
                            wordBreak: "break-word",
                          },
                        }}
                      >
                        <Thead>
                          <Tr>
                            <Th>#</Th>
                            {currentColumns.map((column) => (
                              <Th key={column.key}>{column.label}</Th>
                            ))}
                          </Tr>
                        </Thead>
                        <Tbody>
                          {currentSessionSets.map((set) => (
                            <Tr key={set.setIndex} bg={rowBg}>
                              <Td fontWeight="600">{set.setIndex}</Td>
                              {currentColumns.map((column) => (
                                <Td key={column.key}>{column.render(set)}</Td>
                              ))}
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </Box>
                  )}
                  <Text fontSize="xs" color={textMute} fontWeight="600" mt={2.5}>
                    {t(
                      "sessionPlayer.pendingSessionValidation",
                      "Provisoire jusqu’à la validation de la séance."
                    )}
                  </Text>
                </Box>
              )}
            </Box>
          )}
          <VStack
            id={historyListId}
            align="stretch"
            spacing={2}
            maxH={showAllHistory ? "360px" : undefined}
            overflowY={showAllHistory ? "auto" : undefined}
            tabIndex={showAllHistory ? 0 : undefined}
            role="region"
            aria-label={t("sessionPlayer.history", "Historique")}
            sx={{ "& > *": { flexShrink: 0 }, scrollbarWidth: "thin" }}
          >
          {(showAllHistory ? historyItems : historyItems.slice(0, 6)).map((item) => {
            const open = expandedId === item.id;
            const snapshot = item.snapshot || {};
            const sets = Array.isArray(snapshot.sets) ? snapshot.sets : [];
            const changes = Array.isArray(snapshot.changes) ? snapshot.changes : [];
            const mainLine = getHistoryMainLine(snapshot, t);
            const totalVolume = Number(snapshot?.summary?.totalVolumeKg || 0);
            const itemColumns = getHistoryColumns([snapshot], t);
            return (
              <Box key={item.id} border="1px solid" borderColor={border} borderRadius="16px" overflow="hidden">
                <Button
                  variant="ghost"
                  w="full"
                  h="auto"
                  minH="48px"
                  px={3}
                  py={2.5}
                  borderRadius="0"
                  justifyContent="space-between"
                  rightIcon={<ChevronDownIcon transform={open ? "rotate(180deg)" : "none"} transition="transform .18s ease" />}
                  onClick={() => setExpandedId(open ? "" : item.id)}
                >
                  <HStack minW={0} spacing={2}>
                    <Text fontWeight="600" fontSize="sm" noOfLines={1}>
                      {mainLine || localizeHistorySessionTitle(item.sessionTitle, t) || t("form.session", "Séance")}
                    </Text>
                    {item.rank === 1 && (
                      <Badge colorScheme="green" borderRadius="full">
                        {t("sessionPlayer.personalRecordShort", "PR")}
                      </Badge>
                    )}
                  </HStack>
                  <Text fontSize="xs" color={textMute} flexShrink={0}>
                    {formatHistoryDate(item.date, language)}
                  </Text>
                </Button>

                {open && (
                  <Box bg={expandedBg} px={3} py={3}>
                    {sets.length > 0 && itemColumns.length > 0 && (
                      <Box>
                        <Table
                          size="sm"
                          w="full"
                          tableLayout="fixed"
                          sx={{
                            "th, td": {
                              fontSize: "10px",
                              px: 1,
                              py: 1.25,
                              whiteSpace: "normal",
                              wordBreak: "break-word",
                            },
                          }}
                        >
                          <Thead>
                            <Tr>
                              <Th w="14%">#</Th>
                              {itemColumns.map((column) => (
                                <Th key={column.key}>{column.label}</Th>
                              ))}
                            </Tr>
                          </Thead>
                          <Tbody>
                            {sets.map((set) => (
                              <Tr key={set.setIndex} bg={rowBg}>
                                <Td fontWeight="600">{set.setIndex}</Td>
                                {itemColumns.map((column) => (
                                  <Td key={column.key}>{column.render(set)}</Td>
                                ))}
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                    )}

                    {changes.length > 0 && (
                      <VStack align="stretch" spacing={1.5} mt={sets.length > 0 ? 3 : 0}>
                        {changes.map((change, idx) => (
                          <HStack key={`${change.label}-${idx}`} justify="space-between" gap={3}>
                            <Text fontSize="xs" color={textMute} fontWeight="600" noOfLines={1}>
                              {getHistoryFieldLabel(change.label, t)}
                            </Text>
                            <Text fontSize="xs" fontWeight="600" textAlign="right" noOfLines={2}>
                              {change.display}
                            </Text>
                          </HStack>
                        ))}
                      </VStack>
                    )}

                    {snapshot.legacyDetailsUnavailable && (
                      <Text fontSize="xs" color={textMute} fontWeight="600">
                        {t(
                          "sessionPlayer.legacyHistoryDetailsUnavailable",
                          "Séance effectuée. Les charges et répétitions n’étaient pas encore enregistrées par l’ancienne version du player."
                        )}
                      </Text>
                    )}

                    <HStack justify="space-between" mt={3} spacing={3}>
                      <Text fontSize="xs" color={textMute} fontWeight="600">
                        {localizeHistorySessionTitle(item.sessionTitle, t) || t("form.session", "Séance")}
                      </Text>
                      {totalVolume > 0 && (
                        <Text fontSize="xs" fontWeight="600">
                          {formatHistoryNumber(totalVolume)} kg
                        </Text>
                      )}
                    </HStack>
                  </Box>
                )}
              </Box>
            );
          })}
          </VStack>
          {historyItems.length > 6 && (
            <Button
              size="sm"
              variant="outline"
              w="full"
              minH="36px"
              h="auto"
              py={2}
              whiteSpace="normal"
              borderRadius="full"
              aria-expanded={showAllHistory}
              aria-controls={historyListId}
              onClick={() => setShowAllHistory((value) => !value)}
            >
              {showAllHistory
                ? t("sessionPlayer.showLessHistory", "Voir moins")
                : t("sessionPlayer.showAllHistory", "Voir tout l’historique")}
            </Button>
          )}
        </VStack>
      )}
    </>
  );
}
