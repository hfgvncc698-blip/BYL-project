import { useResultMotion } from "../hooks/useResultMotion";
import { DashboardCount } from "../components/dashboard/DashboardMotion";
import { useCallback, useMemo } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  SimpleGrid,
  Stack,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  useDisclosure,
  useBreakpointValue,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
} from "@chakra-ui/react";
import { AddIcon, CloseIcon, DeleteIcon, SearchIcon } from "@chakra-ui/icons";
import { collection, deleteDoc, doc, getDocs, limit, query, where } from "firebase/firestore";
import { useLocation, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { db } from "../firebaseConfig";
import { useNutritionTheme } from "../styles/nutritionTheme";
import AppLoading from "../components/ui/AppLoading.jsx";
import { useEffect, useLayoutEffect, useState } from "react";
import { useAuth } from "../AuthContext.jsx";
import NutritionQuickCreateModal from "../components/NutritionQuickCreateModal.jsx";
import PageBackButton from "../components/ui/PageBackButton.jsx";
import PageLoadingStatus from "../components/ui/PageLoadingStatus.jsx";
import { usePageLoading } from "../hooks/usePageLoading.js";
import { AppMetricValue, AppSectionHeader, AppSurface } from "../components/ui/AppPrimitives.jsx";
import { useTranslation } from "react-i18next";
import {
  readPageDataCacheEntry,
  restorePageDataCacheEntry,
  runLimited,
  updatePageDataCache,
  writePageDataCache,
} from "../utils/pageDataCache.js";

const NUTRITION_PAGE_CACHE_TTL_MS = 10 * 60 * 1000;

function formatDate(ts, lng = "fr") {
  try {
    if (!ts) return "";
    const d = ts?.toDate
      ? ts.toDate()
      : ts?.seconds
        ? new Date(Number(ts.seconds) * 1000)
        : new Date(ts);
    return d.toLocaleDateString(lng);
  } catch {
    return "";
  }
}

function hasSharedSections(assessment) {
  const sections = assessment?.clientShare?.sections || {};
  return !!assessment?.clientShare?.enabled && Object.values(sections).some(Boolean);
}

function getStatus(assessment, t) {
  if (hasSharedSections(assessment)) return { label: t("nutritionCoach.status.shared", "Partagé"), key: "shared", colorScheme: "green" };
  if (assessment?.status === "final" || assessment?.validated || assessment?.inputs?.nutritionValidated) {
    return { label: t("nutritionCoach.status.validated", "Validé"), key: "validated", colorScheme: "blue" };
  }
  if (assessment?.ration || assessment?.foodSurvey) return { label: t("nutritionCoach.status.inProgress", "En cours"), key: "inProgress", colorScheme: "orange" };
  return { label: t("nutritionCoach.status.draft", "Draft"), key: "draft", colorScheme: "yellow" };
}

function getClientName(assessment, t) {
  return [assessment?.inputs?.prenom, assessment?.inputs?.nom].filter(Boolean).join(" ").trim() || t("dashboard.client", "Client");
}

const normalizeNutritionSearch = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim();

const getNutritionCountHint = (client) => {
  const candidates = [
    client?.nutritionAssessmentCount,
    client?.nutritionAssessmentsCount,
    client?.nutritionFollowupCount,
    client?.nutritionBilansCount,
    client?.nbBilansNutrition,
  ];
  const found = candidates.map(Number).find((n) => Number.isFinite(n));
  return Number.isFinite(found) ? found : null;
};

const getAssessmentMs = (assessment) => {
  const source = assessment?.docSnap?.data?.() || assessment || {};
  const updated = source?.updatedAt;
  const created = source?.createdAt;
  const toMs = (value) =>
    value?.toMillis?.() ||
    (value?.seconds ? Number(value.seconds) * 1000 : 0) ||
    (typeof value === "string" ? Date.parse(value) || 0 : 0);
  return Math.max(toMs(updated), toMs(created), 0);
};

export default function CoachNutritionPage() {
  const { begin: beginPageLoad, state: pageLoadState, fresh: forceFresh } = usePageLoading();
  const { t, i18n } = useTranslation("common");
  const theme = useNutritionTheme();
  const panelProps = {
    borderWidth: "1px",
    borderColor: theme.borderColor,
    borderRadius: "24px",
    bg: theme.surfaceBgStrong,
    boxShadow: "0 14px 34px rgba(15, 23, 42, 0.06)",
  };
  const tileProps = {
    borderWidth: "1px",
    borderColor: theme.borderColor,
    borderRadius: "md",
    bg: theme.surfaceSoft,
  };
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user, isAdmin } = useAuth();
  const params = new URLSearchParams(location.search);
  const adminCoachId = params.get("adminCoachId") || "";
  const effectiveCoachUid = isAdmin && adminCoachId ? adminCoachId : user?.uid;
	  const nutritionPageCacheKey = useMemo(
	    () => (effectiveCoachUid ? `byl:nutrition-page:v1:${effectiveCoachUid}` : null),
	    [effectiveCoachUid]
	  );
  const initialNutritionPageCacheEntry = useMemo(
    () => forceFresh ? null : readPageDataCacheEntry(nutritionPageCacheKey, { ttlMs: NUTRITION_PAGE_CACHE_TTL_MS }),
    [forceFresh, nutritionPageCacheKey]
  );
  const initialNutritionPageCache = initialNutritionPageCacheEntry?.data || null;
  const withAdminCoach = useCallback(
    (path) => {
      if (!isAdmin || !adminCoachId) return path;
      return `${path}${path.includes("?") ? "&" : "?"}adminCoachId=${encodeURIComponent(adminCoachId)}`;
    },
    [adminCoachId, isAdmin]
  );
  const createModal = useDisclosure();
  const deleteModal = useDisclosure();
  const [loading, setLoading] = useState(() => !initialNutritionPageCache);
  const [loadError, setLoadError] = useState(null);
  const [rows, setRows] = useState(() => initialNutritionPageCache?.rows || []);
  const [clientCount, setClientCount] = useState(
    () => Number(initialNutritionPageCache?.clientCount || 0) || 0
  );
  const [pendingDelete, setPendingDelete] = useState(null);
  const [nutritionSearch, setNutritionSearch] = useState("");
  const [nutritionPage, setNutritionPage] = useState(1);
  const isMobile = useBreakpointValue({ base: true, xl: false });
  useEffect(() => setNutritionPage(1), [nutritionSearch, effectiveCoachUid]);

  useLayoutEffect(() => {
    if (forceFresh) return;
    const entry = readPageDataCacheEntry(nutritionPageCacheKey, {
      ttlMs: NUTRITION_PAGE_CACHE_TTL_MS,
    });
    if (!entry) return;
    setRows(entry.data.rows || []);
    setClientCount(Number(entry.data.clientCount || 0) || 0);
    setLoading(false);
  }, [forceFresh, nutritionPageCacheKey]);
  const clientLimit =
    typeof user?.proAccess?.clientLimit === "number"
      ? user.proAccess.clientLimit
      : typeof user?.clientLimit === "number"
      ? user.clientLimit
      : null;

  const loadRows = useCallback(async () => {
    if (!effectiveCoachUid) {
      setRows([]);
      return;
    }
    const load = beginPageLoad();
    try {
    if (!isAdmin) {
      try {
        const payload = await apiFetch("/programs/nutrition-list", {
          method: "POST", timeoutMs: 45000,
          body: JSON.stringify({ coachId: effectiveCoachUid }),
        });
        if (!load.current()) return;
        if (!Array.isArray(payload?.rows) || !Number.isInteger(payload?.clientCount)) {
          throw new Error("Invalid nutrition list");
        }
        const nextRows = [...payload.rows].sort((a, b) => getAssessmentMs(b) - getAssessmentMs(a));
        setRows(nextRows);
        setClientCount(payload.clientCount);
        writePageDataCache(nutritionPageCacheKey, { rows: nextRows, clientCount: payload.clientCount, partial: false });
        load.ready({ assessments: nextRows.length, clients: payload.clientCount });
        return;
      } catch (error) {
        // Only an older local API may use the original SDK compatibility path.
        // Access refusals and failures must not replay an expensive scan.
        if (error?.status !== 404) throw error;
      }
    }
    const clientQueries = [
      query(collection(db, "clients"), where("createdBy", "==", effectiveCoachUid), limit(500)),
      query(collection(db, "clients"), where("coachId", "==", effectiveCoachUid), limit(500)),
      query(collection(db, "clients"), where("coachIds", "array-contains", effectiveCoachUid), limit(500)),
    ];
    const clientSnapsPromise = Promise.all(
      clientQueries.map((clientQuery, index) =>
        getDocs(clientQuery).catch(error => {
          // Legacy ownership branches may be unavailable to some coaches;
          // the primary authorized query must still succeed.
          if (index > 0 && String(error?.code || "").includes("permission-denied")) return { docs: [] };
          throw error;
        })
      )
    );
    void clientSnapsPromise.catch(() => {});

    const cachedEntry = forceFresh ? null : await restorePageDataCacheEntry(nutritionPageCacheKey, {
      ttlMs: NUTRITION_PAGE_CACHE_TTL_MS,
    });
    if (!load.current()) return;
	    if (cachedEntry) {
	      setRows(cachedEntry.data.rows || []);
	      setClientCount(Number(cachedEntry.data.clientCount || 0) || 0);
	      setLoading(false);
          load.cache({ assessments: cachedEntry.data.rows?.length || 0 });
	    }

    const clientSnaps = await clientSnapsPromise;
    if (!load.current()) return;
    const clientsById = new Map();
    clientSnaps.forEach((clientSnap) => {
      clientSnap.docs.forEach((clientDoc) => {
        if (!clientsById.has(clientDoc.id)) {
          clientsById.set(clientDoc.id, { id: clientDoc.id, ...clientDoc.data() });
        }
      });
    });
    const clientList = Array.from(clientsById.values());
    if (!cachedEntry) setClientCount(clientList.length);

    const toRows = (groups) =>
      groups
        .flat()
        .sort((a, b) => getAssessmentMs(b) - getAssessmentMs(a))
        .map(({ docSnap, clientId }) => ({ id: docSnap.id, clientId, ...docSnap.data() }))
        .filter(Boolean);

    const fetchAssessmentGroup = async (client) => {
      const clientId = client.id;
        const snap = await getDocs(collection(db, "clients", clientId, "nutrition_assessments"));
        return snap.docs.map((docSnap) => ({ docSnap, clientId }));
    };

    const priorityClients = clientList.filter((client) => {
      const count = getNutritionCountHint(client);
      return count == null ? client?.hasNutritionFollowup || client?.nutritionFollowup : count > 0;
    });
    const priorityIds = new Set(priorityClients.map((client) => client.id));
    const remainingClients = clientList.filter((client) => !priorityIds.has(client.id));

    // One bounded queue: known follow-ups first, without delaying other clients.
    const groups = await runLimited([...priorityClients, ...remainingClients], fetchAssessmentGroup, 12);
    if (!load.current()) return;
	    const nextRows = toRows(groups);
	    setRows(nextRows);
        setClientCount(clientList.length);
	    const nextPayload = {
	      rows: nextRows,
	      clientCount: clientList.length,
	      partial: false,
	    };
	    writePageDataCache(nutritionPageCacheKey, nextPayload);
        load.ready({ assessments: nextRows.length, clients: clientList.length });
    } catch (error) {
      if (!load.current()) return;
      load.error();
      throw error;
    }
	  }, [beginPageLoad, forceFresh, effectiveCoachUid, nutritionPageCacheKey, isAdmin]);

  const handleDelete = useCallback(
	    async (clientId, assessmentId) => {
	      try {
	        await deleteDoc(doc(db, "clients", clientId, "nutrition_assessments", assessmentId));
	        const nextRows = rows.filter((row) => !(row.clientId === clientId && row.id === assessmentId));
	        const nextPayload = {
	          rows: nextRows,
	          clientCount,
	        };
	        setRows(nextRows);
	        updatePageDataCache(nutritionPageCacheKey, (cached) =>
	          cached
	            ? {
	                ...cached,
	                rows: nextRows,
	              }
	            : cached
	        );
	        writePageDataCache(nutritionPageCacheKey, nextPayload);
        toast({
          status: "success",
          title: t("nutritionCoach.toasts.deleted.title", "Bilan supprimé"),
          description: t("nutritionCoach.toasts.deleted.description", "Le suivi nutrition a bien été supprimé."),
        });
      } catch (error) {
        toast({
          status: "error",
          title: t("nutritionCoach.toasts.deleteError.title", "Suppression impossible"),
          description: error?.message || t("nutritionCoach.toasts.deleteError.description", "Le bilan n’a pas pu être supprimé."),
        });
      }
    },
	    [clientCount, effectiveCoachUid, nutritionPageCacheKey, rows, t, toast]
	  );

  const askDelete = useCallback((row) => {
    setPendingDelete(row);
    deleteModal.onOpen();
  }, [deleteModal]);

  const handleCloseCreateModal = useCallback(
    (options = {}) => {
      createModal.onClose();
      if (!options?.skipRouteCleanup && location.search) {
        navigate(withAdminCoach("/nutrition-coach"), { replace: true });
      }
    },
    [createModal, location.search, navigate, withAdminCoach]
  );

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("new") === "1") {
      createModal.onOpen();
    }
  }, [createModal, location.search]);

  useEffect(() => {
    let alive = true;
    setLoadError(null);
    loadRows()
      .catch((error) => {
        console.error("[CoachNutritionPage] nutrition rows load failed", error);
        if (alive) {
          setLoadError(error);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [loadRows]);

  const retryLoadRows = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    loadRows()
      .catch((error) => {
        console.error("[CoachNutritionPage] nutrition rows reload failed", error);
        setLoadError(error);
      })
      .finally(() => setLoading(false));
  }, [loadRows]);

  const stats = useMemo(() => {
    const distinctClients = new Set(rows.map((row) => row.clientId).filter(Boolean)).size;
    return {
      totalClients: distinctClients,
      totalAssessments: rows.length,
      shared: rows.filter((row) => hasSharedSections(row)).length,
      inProgress: rows.filter((row) => getStatus(row, t).key === "inProgress").length,
    };
  }, [rows, t]);

  const filteredRows = useMemo(() => {
    const queryText = normalizeNutritionSearch(nutritionSearch);
    if (!queryText) return rows;
    const language = i18n.resolvedLanguage || i18n.language || "fr";
    return rows.filter((row) => {
      const objective = row?.inputs?.objectif || row?.inputs?.objective || t("nutritionCoach.defaultObjective", "Bilan nutrition");
      const date = formatDate(row?.updatedAt || row?.createdAt, language);
      return normalizeNutritionSearch([getClientName(row, t), objective, date].join(" ")).includes(queryText);
    });
  }, [i18n.language, i18n.resolvedLanguage, nutritionSearch, rows, t]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / 25));
  const currentPage = Math.min(nutritionPage, pageCount);
  const visibleRows = filteredRows.slice((currentPage - 1) * 25, currentPage * 25);

  const resultsRef = useResultMotion(JSON.stringify(visibleRows.map(row => [row.clientId, row.id])));

  if (loading) return <AppLoading label={t("nutritionCoach.loading", "Chargement de l’espace nutrition...")} />;

  return (
    <Box data-tour-page="coach-nutrition" minH="100vh" bg={theme.pageBg} color={theme.textColor} p={{ base: 3, md: 6 }} pb={{ base: 28, md: 6 }}>
      <PageLoadingStatus state={pageLoadState} />
      <Box maxW="1180px" mx="auto">
        <AppSurface p={{ base: 4, md: 5 }} mb={4}>
          <Flex align="flex-start" gap={3}>
            <PageBackButton fallbackTo={withAdminCoach("/coach-dashboard")} />
            <AppSectionHeader
              flex="1" minW={0}
              title={t("nav.nutrition", "Nutrition")}
              subtitle={t("nutritionCoach.subtitle", "Retrouve ici les patients qui ont déjà un suivi nutrition afin de relancer, ajuster ou ouvrir leur dossier.")}
              headingAs="h1"
              action={(
                <HStack spacing={2} flexWrap="wrap" justify="flex-end">
                  <Button leftIcon={<AddIcon boxSize={3} />} minH="44px" h="auto" py={2} whiteSpace="normal" data-tour="nutrition-new" {...theme.primaryButtonProps} onClick={createModal.onOpen}>
                    {t("nutritionCoach.createFollowup", "Créer un suivi nutrition")}
                  </Button>
                </HStack>
              )}
              direction={{ base: "column", lg: "row" }}
              align={{ base: "stretch", lg: "center" }}
            />
          </Flex>
        </AppSurface>

        <SimpleGrid className="byl-rise" data-tour="nutrition-stats" columns={3} spacing={{ base: 1.5, md: 4 }} mb={4}>
          <AppSurface variant="tile" p={{ base: 3, md: 4 }}>
            <Flex direction="column" align="flex-start" justify="space-between" gap={2} h="100%">
              <Text minW={0} textAlign="start" fontSize="sm" color={theme.subtleText} fontWeight="600" lineHeight="1.4">{t("nutritionCoach.stats.mobilePatients", "Patients")}</Text>
              <AppMetricValue flexShrink={0} textAlign="end" fontSize={{ base: "xl", md: "28px" }} lineHeight="1">
                <DashboardCount key={clientCount} value={clientCount} />{clientLimit == null ? null : `/${clientLimit}`}
              </AppMetricValue>
            </Flex>
          </AppSurface>
          <AppSurface variant="tile" p={{ base: 3, md: 4 }}>
            <Flex direction="column" align="flex-start" justify="space-between" gap={2} h="100%">
              <Text minW={0} textAlign="start" fontSize="sm" color={theme.subtleText} fontWeight="600" lineHeight="1.4">{t("nutritionCoach.stats.mobileAssessments", "Bilans")}</Text>
              <AppMetricValue flexShrink={0} textAlign="end" fontSize={{ base: "xl", md: "28px" }} lineHeight="1"><DashboardCount key={stats.totalAssessments} value={stats.totalAssessments} /></AppMetricValue>
            </Flex>
          </AppSurface>
          <AppSurface variant="tile" p={{ base: 3, md: 4 }}>
            <Flex direction="column" align="flex-start" justify="space-between" gap={2} h="100%">
              <Text minW={0} textAlign="start" fontSize="sm" color={theme.subtleText} fontWeight="600" lineHeight="1.4">{t("nutritionCoach.stats.mobileFollowup", "Partagés / suivi")}</Text>
              <AppMetricValue flexShrink={0} textAlign="end" fontSize={{ base: "lg", md: "28px" }} lineHeight="1">
                <DashboardCount key={`shared-${stats.shared}`} value={stats.shared} />/
                <DashboardCount key={`progress-${stats.inProgress}`} value={stats.inProgress} />
              </AppMetricValue>
            </Flex>
          </AppSurface>
        </SimpleGrid>

        <Box data-tour="nutrition-bilans" {...panelProps} p={4}>
          <HStack align="center" justify="space-between" gap={3} mb={4} flexWrap="wrap">
            <InputGroup maxW={{ base: "100%", md: "430px" }}>
              <InputLeftElement pointerEvents="none" h="44px">
                <SearchIcon color={theme.mutedText} />
              </InputLeftElement>
              <Input
                minH="44px"
                value={nutritionSearch}
                onChange={(event) => setNutritionSearch(event.target.value)}
                placeholder={t("nutritionCoach.searchPlaceholder", "Rechercher un patient, un objectif ou une date…")}
                aria-label={t("nutritionCoach.searchPlaceholder", "Rechercher un patient, un objectif ou une date…")}
                borderRadius="full"
                bg={theme.surfaceSoft}
                borderColor={theme.borderColor}
                _hover={{ borderColor: theme.borderColorStrong }}
                _focusVisible={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
              />
              {nutritionSearch ? (
                <InputRightElement h="44px" w="44px">
                  <IconButton
                    aria-label={t("nutritionCoach.clearSearch", "Effacer la recherche")}
                    icon={<CloseIcon boxSize="10px" />}
                    size="sm" minW="44px" minH="44px"
                    variant="ghost"
                    borderRadius="full"
                    onClick={() => setNutritionSearch("")}
                  />
                </InputRightElement>
              ) : null}
            </InputGroup>
            {nutritionSearch ? (
              <Text fontSize="sm" color={theme.mutedText} fontWeight="600">
                {t("nutritionCoach.searchResults", "{{count}} résultat(s)", { count: filteredRows.length })}
              </Text>
            ) : null}
          </HStack>
          {loadError ? (
            <Alert status="error" borderRadius="16px" alignItems="flex-start">
              <AlertIcon mt={1} />
              <Box flex="1">
                <AlertTitle>{t("nutritionCoach.loadError.title", "Chargement des bilans impossible")}</AlertTitle>
                <AlertDescription display="block" color={theme.mutedText}>
                  {t(
                    "nutritionCoach.loadError.description",
                    "Les suivis nutrition n’ont pas pu être récupérés. Les chiffres affichés peuvent donc être incomplets."
                  )}
                </AlertDescription>
                <Button mt={3} size="sm" variant="outline" borderRadius="12px" onClick={retryLoadRows}>
                  {t("common.retry", "Réessayer")}
                </Button>
              </Box>
            </Alert>
          ) : rows.length === 0 ? (
            <Text color={theme.mutedText}>{t("nutritionCoach.empty", "Aucun dossier nutrition détecté pour le moment.")}</Text>
          ) : filteredRows.length === 0 ? (
            <Text color={theme.mutedText}>{t("nutritionCoach.noSearchResults", "Aucun suivi nutrition ne correspond à cette recherche.")}</Text>
          ) : (
            <>
            {isMobile ? <Stack ref={resultsRef} spacing={3}>
              {visibleRows.map((row) => {
                const status = getStatus(row, t);
                const clientName = getClientName(row, t);
                const objective = row?.inputs?.objectif || row?.inputs?.objective || t("nutritionCoach.defaultObjective", "Bilan nutrition");
                return (
                  <Box key={`${row.clientId}/${row.id}`} {...tileProps} bg={theme.surfaceBgStrong} borderRadius="24px" p={4} boxShadow="0 10px 24px rgba(15, 23, 42, 0.05)">
                    <Stack spacing={3}>
                      <Box minW={0}>
                        <Text fontWeight="600" overflowWrap="anywhere">{clientName}</Text>
                        <Text fontSize="sm" color={theme.mutedText}>{formatDate(row?.updatedAt || row?.createdAt, i18n.resolvedLanguage) || t("common.unknownDate", "Date inconnue")}</Text>
                        <Text fontSize="sm" mt={1} overflowWrap="anywhere">{objective}</Text>
                        <HStack mt={2} spacing={2} flexWrap="wrap">
                          <Badge colorScheme={status.colorScheme} borderRadius="full" px={2}>{status.label}</Badge>
                          <Badge colorScheme={hasSharedSections(row) ? "green" : "gray"} borderRadius="full" px={2}>
                            {hasSharedSections(row) ? t("nutritionCoach.share.patient", "Patient") : t("nutritionCoach.share.internal", "Interne")}
                          </Badge>
                        </HStack>
                      </Box>
                      <Stack direction={{ base: "column", md: "row" }} spacing={2} align="stretch">
                        <IconButton
                          size="sm"
                          alignSelf={{ base: "flex-end", md: "flex-start" }}
                          w="44px"
                          h="44px"
                          minW="44px"
                          aria-label={t("nutritionCoach.deleteAssessment", "Supprimer le bilan")}
                          bg="rgba(239,68,68,0.14)"
                          color="#EF4444"
                          borderRadius="full"
                          icon={<DeleteIcon boxSize="15px" />}
                          onClick={() => askDelete(row)}
                        />
                        <Button flex="1" minW={0} px={2} size="sm" variant="outline" borderRadius="full" minH="44px" h="auto" py={2} whiteSpace="normal" lineHeight="1.4" fontSize="sm" onClick={() => navigate(withAdminCoach(`/clients/${row.clientId}`))}>
                          {t("nutritionCoach.openFile", "Voir le dossier patient")}
                        </Button>
                        <Button flex="1" minW={0} px={2} size="sm" {...theme.primaryButtonProps} borderRadius="full" minH="44px" h="auto" py={2} whiteSpace="normal" lineHeight="1.4" fontSize="sm" onClick={() => navigate(withAdminCoach(`/clients/${row.clientId}/nutrition/${row.id}`))}>
                          {t("nutritionCoach.openAssessment", "Consulter le bilan nutrition")}
                        </Button>
                      </Stack>
                    </Stack>
                  </Box>
                );
              })}
            </Stack> : <Box overflowX="auto">
              <Table size="sm" sx={{ tableLayout: "fixed", td: { py: 4, px: 2, verticalAlign: "middle", overflowWrap: "anywhere" }, th: { px: 2, whiteSpace: "normal" } }}>
                <colgroup><col style={{ width: "12%" }} /><col style={{ width: "11%" }} /><col /><col style={{ width: "9%" }} /><col style={{ width: "9%" }} /><col style={{ width: "440px" }} /></colgroup>
                <Thead>
                  <Tr>
                    <Th>{t("nutritionCoach.table.patient", "Patient")}</Th>
                    <Th>{t("nutritionCoach.table.date", "Date")}</Th>
                    <Th>{t("nutritionCoach.table.objective", "Objectif")}</Th>
                    <Th>{t("nutritionCoach.table.status", "Statut")}</Th>
                    <Th>{t("nutritionCoach.table.share", "Partage")}</Th>
                    <Th isNumeric>{t("nutritionCoach.table.actions", "Actions")}</Th>
                  </Tr>
                </Thead>
                <Tbody ref={resultsRef}>
                  {visibleRows.map((row) => {
                    const status = getStatus(row, t);
                    const clientName = getClientName(row, t);
                    const objective = row?.inputs?.objectif || row?.inputs?.objective || t("nutritionCoach.defaultObjective", "Bilan nutrition");
                    return (
                      <Tr key={`${row.clientId}/${row.id}`}>
                        <Td minW="140px">{clientName}</Td>
                        <Td whiteSpace="nowrap">{formatDate(row?.updatedAt || row?.createdAt, i18n.resolvedLanguage)}</Td>
                        <Td minW="160px">{objective}</Td>
                        <Td>
                          <Badge colorScheme={status.colorScheme} borderRadius="full" px={2}>
                            {status.label}
                          </Badge>
                        </Td>
                        <Td>
                          <Badge colorScheme={hasSharedSections(row) ? "green" : "gray"} borderRadius="full" px={2}>
                            {hasSharedSections(row) ? t("nutritionCoach.share.patient", "Patient") : t("nutritionCoach.share.internal", "Interne")}
                          </Badge>
                        </Td>
                        <Td isNumeric>
                          <Stack data-tour="nutrition-actions" direction="row" align="center" justify="flex-end" spacing={2} sx={{ button: { minHeight: "44px", whiteSpace: "nowrap", flexShrink: 0 } }}>
                            <Button size="sm" variant="outline" borderRadius="full" onClick={() => navigate(withAdminCoach(`/clients/${row.clientId}`))}>
                              {t("nutritionCoach.openFile", "Voir le dossier patient")}
                            </Button>
                            <Button size="sm" {...theme.primaryButtonProps} borderRadius="full" onClick={() => navigate(withAdminCoach(`/clients/${row.clientId}/nutrition/${row.id}`))}>
                              {t("nutritionCoach.openAssessment", "Consulter le bilan nutrition")}
                            </Button>
                            <IconButton
                              alignSelf="flex-end" w="44px" minW="44px"
                              size="sm"
                              aria-label={t("nutritionCoach.deleteAssessment", "Supprimer le bilan")}
                              bg="rgba(239,68,68,0.14)"
                              color="#EF4444"
                              borderRadius="14px"
                              icon={<DeleteIcon boxSize="15px" />}
                              onClick={() => askDelete(row)}
                            />
                          </Stack>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Box>}
            {pageCount > 1 && <HStack justify="center" mt={4}>
              <Button data-testid="nutrition-previous" isDisabled={currentPage === 1} onClick={() => setNutritionPage(currentPage - 1)}>{t("common.previous", "Précédent")}</Button>
              <Text data-testid="nutrition-page">{currentPage} / {pageCount}</Text>
              <Button data-testid="nutrition-next" isDisabled={currentPage === pageCount} onClick={() => setNutritionPage(currentPage + 1)}>{t("common.next", "Suivant")}</Button>
            </HStack>}
            </>
          )}
        </Box>
      </Box>
      <NutritionQuickCreateModal
        isOpen={createModal.isOpen}
        onClose={handleCloseCreateModal}
        user={user}
        ownerUid={effectiveCoachUid}
        clientLimit={clientLimit}
        navigate={navigate}
        toast={toast}
      />
      <Modal isOpen={deleteModal.isOpen} onClose={deleteModal.onClose} isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="24px" mx={3}>
          <ModalHeader>{t("nutritionCoach.deleteAssessment", "Supprimer le bilan")}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text>
              {t("nutritionCoach.deleteConfirm", "Es-tu sûr de vouloir supprimer ce bilan nutrition ? Cette action est définitive.")}
            </Text>
          </ModalBody>
          <ModalFooter>
            <HStack spacing={3} flexWrap="wrap" sx={{ button: { minHeight: "44px" } }}>
              <Button variant="outline" onClick={deleteModal.onClose}>
                {t("common.cancel", "Annuler")}
              </Button>
              <Button
                bg="rgba(239,68,68,0.14)"
                color="#EF4444"
                _hover={{ bg: "rgba(239,68,68,0.22)" }}
                onClick={async () => {
                  const target = pendingDelete;
                  deleteModal.onClose();
                  if (!target?.clientId || !target?.id) return;
                  await handleDelete(target.clientId, target.id);
                  setPendingDelete(null);
                }}
              >
                {t("common.delete", "Supprimer")}
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
