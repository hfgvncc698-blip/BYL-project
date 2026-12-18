import { useResultMotion } from "../hooks/useResultMotion";
import PlanInclusionBadge from "./PlanInclusionBadge";
import { apiFetch } from "../utils/api";
import { readDashboardTemplates } from "../utils/dashboardTemplates.js";
// src/components/ProgramsPage.jsx
import React, { useEffect, useLayoutEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  Box,
  Container,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  Icon,
  SimpleGrid,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  Portal,
  useColorModeValue,
  Stack,
  IconButton,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  VStack,
  Text,
  Badge,
  HStack,
  useToast,
  Link as ChakraLink,
  Select,
  useBreakpointValue,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Flex,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, CopyIcon, SearchIcon, CloseIcon } from "@chakra-ui/icons";
import { MdAutoAwesome, MdMoreVert, MdOutlineFitnessCenter } from "react-icons/md";
import { useNavigate, Link, useLocation } from "react-router-dom";
import AppLoading from "./ui/AppLoading";
import {
  collection,
  getDocs as firestoreGetDocs,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  query,
  where,
  limit,
} from "firebase/firestore";
import { db } from "../firebase";
import { setProgramDoc as setDoc } from '../utils/safeProgramWrite';
import { programReadDeadline } from "../utils/programReadDeadline";
const getDocs = (ref) => programReadDeadline(firestoreGetDocs(ref));
import { confirmOperation } from "../utils/confirmedOperation";
import { createProgramAssignmentOperation } from "../utils/programWriteOperations";
import AssignmentPlacement from './client/AssignmentPlacement';
import { useAuth } from "../AuthContext";
import { useTranslation } from "react-i18next";
import { notify } from "../utils/notify";
import { useAppTheme } from "../styles/appTheme";
import { canUseGuidedProgram } from "../utils/proPlanAccess";
import { formatProgramActiveWeeks, getProgramActiveWeeksLabel } from "../utils/programDuration";
import PageBackButton from "./ui/PageBackButton";
import { DashboardCount } from "./dashboard/DashboardMotion";
import PageLoadingStatus from "./ui/PageLoadingStatus";
import { usePageLoading } from "../hooks/usePageLoading";
import { AppSectionHeader, AppSurface } from "./ui/AppPrimitives.jsx";
import {
  readPageDataCacheEntry,
  restorePageDataCacheEntry,
  runLimited,
  writePageDataCache,
} from "../utils/pageDataCache";
import { buildDuplicatedProgramPayload } from "../utils/programDuplication";
import { isClientProgram, asReusableTemplate, libraryLabels, libraryDraftLabels, programClientName, resolvePreparedClient } from '../utils/programLibrary';

/* -------- helpers -------- */
const PROGRAMS_PAGE_CACHE_TTL_MS = 10 * 60 * 1000;

function getSessionCount(p) {
  if (!p) return 0;
  if (Array.isArray(p.sessions)) return p.sessions.length;
  if (typeof p.nbSeances === "number") return p.nbSeances;
  if (Array.isArray(p.seances)) return p.seances.length;
  return 0;
}

function formatCreatedAt(p, locale = "fr-FR") {
  try {
    if (p.createdAt?.toDate) return p.createdAt.toDate().toLocaleDateString(locale);
    if (p.createdAt?.seconds) return new Date(p.createdAt.seconds * 1000).toLocaleDateString(locale);
  } catch {}
  return "–";
}

const capitalizeFirst = (s = "") => {
  const str = String(s || "").trim();
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
};

const prettifyKey = (key = "") => {
  const s = String(key || "").trim();
  if (!s) return "";
  return s.replace(/_/g, " ").replace(/\s+/g, " ").trim();
};

const makeDefaultProgramName = (objectifUIKey, objectifFallback, nbSeances) => {
  const baseKey = objectifUIKey || objectifFallback || "";
  const label = capitalizeFirst(prettifyKey(baseKey));
  const n = Number(nbSeances) || 1;
  if (!label) return `Programme — ${n}x/Sem`;
  return `${label} — ${n}x/Sem`;
};

const normalizeNameForCompare = (s = "") =>
  String(s || "")
    .replace(/\u2014/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const normalizeSearchText = (value = "") =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim();

const isLegacyAutoName = (existingName, objectifUIKey, objectifFallback, nbSeances) => {
  const n = Number(nbSeances) || 1;
  const candidateNew = normalizeNameForCompare(
    makeDefaultProgramName(objectifUIKey, objectifFallback, n)
  );

  const old1 = normalizeNameForCompare(`${objectifFallback || ""} — ${n}x/Sem`);
  const old2 = normalizeNameForCompare(`${objectifFallback || ""} — ${n}x/sem`);
  const old3 = normalizeNameForCompare(`${objectifFallback || ""} - ${n}x/Sem`);
  const old4 = normalizeNameForCompare(`${objectifFallback || ""} - ${n}x/sem`);
  const old5 = normalizeNameForCompare(`${objectifUIKey || ""} — ${n}x/Sem`);
  const old6 = normalizeNameForCompare(`${objectifUIKey || ""} - ${n}x/Sem`);

  const cur = normalizeNameForCompare(existingName);

  if (!cur) return true;
  if (cur === candidateNew) return true;
  if (cur === old1 || cur === old2 || cur === old3 || cur === old4 || cur === old5 || cur === old6) return true;
  if (objectifFallback && cur === normalizeNameForCompare(objectifFallback)) return true;
  if (objectifUIKey && cur === normalizeNameForCompare(objectifUIKey)) return true;

  return false;
};

const isAutoProgramme = (p) => {
  const o = String(p?.origine || "").toLowerCase();
  return o.includes("auto");
};

const getCachedAssignedProgramCount = (client) => {
  const candidates = [
    client?.sportProgramCount,
    client?.programmesSportifs,
    client?.programmesCount,
    client?.programmeCount,
    client?.nbProgrammes,
  ];
  const found = candidates.map(Number).find((n) => Number.isFinite(n));
  return Number.isFinite(found) ? found : null;
};

const getClientDisplayName = (client) =>
  programClientName(client) || 'Client';

export default function ProgramsPage() {
  const { begin: beginPageLoad, state: pageLoadState, fresh: forceFresh } = usePageLoading();
  const { t, i18n } = useTranslation("common");
  const theme = useAppTheme();
  const locale = i18n.language || "fr-FR";

  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const isMobileProgramsLayout = useBreakpointValue(
    { base: true, xl: false },
    { ssr: false }
  ) ?? true;
  const params = new URLSearchParams(location.search);
  const adminCoachId = params.get("adminCoachId") || "";
  const effectiveCoachUid = isAdmin && adminCoachId ? adminCoachId : user?.uid;
  const withAdminCoach = useCallback(
    (path) => {
      if (!isAdmin || !adminCoachId) return path;
      return `${path}${path.includes("?") ? "&" : "?"}adminCoachId=${encodeURIComponent(adminCoachId)}`;
    },
    [adminCoachId, isAdmin]
  );
  const guidedProgramAllowed = useMemo(
    () =>
      canUseGuidedProgram(
        user?.proAccess || {
          packageKey: user?.packageKey,
          packageTier: user?.packageTier,
          branding: user?.branding,
        }
      ),
    [user?.branding, user?.packageKey, user?.packageTier, user?.proAccess]
  );
	  const programsPageCacheKey = useMemo(
	    () => (effectiveCoachUid ? `byl:programs-page:v1:${effectiveCoachUid}` : null),
	    [effectiveCoachUid]
	  );
  const initialProgramsPageCacheEntry = useMemo(
    () => forceFresh ? null : readPageDataCacheEntry(programsPageCacheKey, { ttlMs: PROGRAMS_PAGE_CACHE_TTL_MS }),
    [forceFresh, programsPageCacheKey]
  );
  const initialProgramsPageCache = initialProgramsPageCacheEntry?.data || null;

  const [programmes, setProgrammes] = useState(() => initialProgramsPageCache?.programmes || []);
  const [clients, setClients] = useState(() => initialProgramsPageCache?.clients || []);
  const [assignedCounts, setAssignedCounts] = useState(() => initialProgramsPageCache?.assignedCounts || {});
  const [assignedClientsMap, setAssignedClientsMap] = useState(
    () => initialProgramsPageCache?.assignedClientsMap || {}
  );
  const [assignmentsReady, setAssignmentsReady] = useState(false);
  const [loading, setLoading] = useState(() => !initialProgramsPageCache);

  useLayoutEffect(() => {
    if (forceFresh) return;
    const entry = readPageDataCacheEntry(programsPageCacheKey, {
      ttlMs: PROGRAMS_PAGE_CACHE_TTL_MS,
    });
    if (!entry) return;
    setProgrammes(entry.data.programmes || []);
    setClients(entry.data.clients || []);
    setAssignedCounts(entry.data.assignedCounts || {});
    setAssignedClientsMap(entry.data.assignedClientsMap || {});
    setLoading(false);
  }, [forceFresh, programsPageCacheKey]);

  const choiceModal = useDisclosure();
  const confirmModal = useDisclosure();
  const assignedToModal = useDisclosure();
  const assignClientModal = useDisclosure();

  const [toDeleteId, setToDeleteId] = useState(null);
  const [selectedAssignedBaseProgramId, setSelectedAssignedBaseProgramId] = useState(null);
  const [selectedProgramForAssign, setSelectedProgramForAssign] = useState(null);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [assignmentPlacement, setAssignmentPlacement] = useState('auto');
  useEffect(() => setAssignmentPlacement('auto'), [selectedClientId]);
  const [assigningClient, setAssigningClient] = useState(false);
  const assignmentOperationRef = useRef(null);
  const assignmentBusyRef = useRef(false);
  const [duplicatingProgramId, setDuplicatingProgramId] = useState(null);
  const [programSearch, setProgramSearch] = useState("");
  const [programPage, setProgramPage] = useState(0);
  const [libraryFilter, setLibraryFilter] = useState('templates');
  const libraryText = libraryLabels[(i18n.resolvedLanguage || i18n.language || 'fr').split('-')[0]] || libraryLabels.fr;
  const draftLabel = libraryDraftLabels[(i18n.resolvedLanguage || i18n.language || 'fr').split('-')[0]] || libraryDraftLabels.fr;

  const pageBg = theme.pageBg;
  const cardBg = theme.surfaceBg;
  const panelBg = theme.surfaceBgStrong;
  const subtleBg = theme.surfaceSoft;
  const borderColor = theme.borderColor;
  const textMuted = theme.mutedText;
  const titleColor = theme.textColor;
  const hoverBg = useColorModeValue("rgba(15,23,42,0.04)", "rgba(255,255,255,0.05)");
  const choiceModalBg = useColorModeValue("white", "#0F172A");
  const choiceModalColor = useColorModeValue("gray.900", "white");
  const choiceModalBorder = useColorModeValue("blackAlpha.100", "whiteAlpha.120");
  const choiceActionBorder = useColorModeValue("rgba(15,23,42,0.10)", "rgba(255,255,255,0.14)");
  const choiceActionBg = useColorModeValue("white", "rgba(255,255,255,0.03)");
  const choiceActionHoverBg = useColorModeValue("rgba(15,23,42,0.04)", "rgba(255,255,255,0.06)");
  const choiceActionHoverBorder = useColorModeValue("rgba(15,23,42,0.18)", "rgba(255,255,255,0.26)");
  const choiceActionHoverShadow = useColorModeValue(
    "0 10px 24px rgba(15,23,42,0.08)",
    "0 12px 26px rgba(0,0,0,0.24)"
  );
  const softShadow = useColorModeValue(
    "0 22px 70px rgba(15,23,42,0.08)",
    "0 22px 70px rgba(0,0,0,0.28)"
  );

  const getMillis = (p) => {
    if (p.createdAt?.toDate) return p.createdAt.toDate().getTime();
    if (p.createdAt?.seconds) return p.createdAt.seconds * 1000;
    return 0;
  };

  const GOAL_LABEL_KEY = useMemo(
    () => ({
      prise_de_masse: "massGain",
      perte_de_poids: "weightLoss",
      force: "strength",
      endurance: "endurance",
      remise_au_sport: "returnToSport",
      postural: "posture",
    }),
    []
  );

  const prettyGoal = useCallback(
    (objectif) => {
      if (!objectif) return "";
      const key = String(objectif).trim();
      const labelKey = GOAL_LABEL_KEY[key] || null;
      if (!labelKey) return capitalizeFirst(prettifyKey(key));
      return t(`autoQ.goals.${labelKey}`, key);
    },
    [GOAL_LABEL_KEY, t]
  );

  const prettyProgramName = useCallback(
    (p) => {
      if (!p) return t("myPrograms.untitled", "Sans titre");

      const objectifUiKey = p.objectifUI || "";
      const objectifFallback = p.objectif || "";
      const n = getSessionCount(p) || 1;

      const defaultName = makeDefaultProgramName(objectifUiKey, objectifFallback, n);

      const rawName =
        p.nomProgramme && typeof p.nomProgramme === "string"
          ? p.nomProgramme.trim()
          : "";

      if (rawName && isLegacyAutoName(rawName, objectifUiKey, objectifFallback, n)) {
        return defaultName;
      }

      if (rawName) return rawName;

      return defaultName || t("myPrograms.untitled", "Sans titre");
    },
    [t]
  );

  const filteredProgrammes = useMemo(() => {
    const queryText = normalizeSearchText(programSearch);
    return programmes.filter((program) => {
      if (libraryFilter === 'templates' && isClientProgram(program)) return false;
      if (libraryFilter === 'clients' && !isClientProgram(program)) return false;
      const goal = program?.objectifUI || program?.objectif || "";
      const searchableText = normalizeSearchText(
        `${prettyProgramName(program)} ${prettyGoal(goal)} ${prettifyKey(goal)} ${program.preparedForClientName || ''}`
      );
      return searchableText.includes(queryText);
    });
  }, [prettyGoal, prettyProgramName, programSearch, programmes, libraryFilter]);
  const programPageCount = Math.max(1, Math.ceil(filteredProgrammes.length / 25));
  const currentProgramPage = Math.min(programPage, programPageCount - 1);
  const visibleProgrammes = filteredProgrammes.slice(currentProgramPage * 25, (currentProgramPage + 1) * 25);
  const resultRef = useResultMotion(JSON.stringify(visibleProgrammes.map(p => p.id)));
  useEffect(() => { setProgramPage(0); }, [programSearch, libraryFilter, effectiveCoachUid]);


  const openBaseProgram = useCallback(
    (baseProg) => {
      if (!baseProg?.id) return;
      const fallbackName = prettyProgramName(baseProg);

      if (isAutoProgramme(baseProg)) {
        navigate(withAdminCoach(`/auto-program-preview/${baseProg.id}`), {
          state: { prefetchedProgram: baseProg.__summaryOnly ? undefined : baseProg, programmeName: fallbackName, from: "programsPage" },
        });
        return;
      }

      navigate(withAdminCoach(`/programmes/${baseProg.id}`), {
        state: { prefetchedProgram: baseProg.__summaryOnly ? undefined : baseProg, programmeName: fallbackName, from: "programsPage" },
      });
    },
    [navigate, prettyProgramName, withAdminCoach]
  );

  const openAssignedProgramForClient = useCallback(
    ({ clientId, assignedProgramId, isAuto, fallbackName }) => {
      if (!clientId || !assignedProgramId) return;

      if (isAuto) {
        navigate(withAdminCoach(`/auto-program-preview/${clientId}/${assignedProgramId}`), {
          state: { programmeName: fallbackName || "", from: "programsPage", clientId },
        });
        return;
      }

      navigate(withAdminCoach(`/clients/${clientId}/programmes/${assignedProgramId}`), {
        state: { programmeName: fallbackName || "", from: "programsPage" },
      });
    },
    [navigate, withAdminCoach]
  );

	  const fetchData = useCallback(async ({ force = false } = {}) => {
	    if (!effectiveCoachUid) return;
        const load = beginPageLoad();
        setAssignmentsReady(false);
        let readsActive = true;
	    try {
      // Admin previews retain their existing SDK path. Grouping is cost-qualified
      // for the ordinary coach rules; never infer authorization from this cache.
      const groupedPromise = isAdmin ? Promise.resolve(null) : apiFetch('/programs/program-assignments', {
        method: 'POST', timeoutMs: 45000, body: JSON.stringify({ coachId: effectiveCoachUid }),
      }).then(value => {
        if (!Array.isArray(value?.clients) || !value?.assignments || typeof value.assignments !== 'object')
          throw new Error('Invalid assignment response');
        for (const client of value.clients) {
          const count = getCachedAssignedProgramCount(client);
          if (typeof client.id !== 'string' || !client.id ||
              ((count == null || count > 0) && !Array.isArray(value.assignments[client.id])))
            throw new Error('Incomplete assignment response');
        }
        return value;
      }).catch(error => {
        if (error.status === 404) return null; // Older local/API version only.
        throw error; // Never repeat a denied or failed scan through the SDK.
      });
      const clientSnapsPromise = groupedPromise.then(value => value
        ? [{ docs: value.clients.map(client => ({ id: client.id, data: () => client })) }]
        : Promise.all([
        getDocs(query(collection(db, "clients"), where("createdBy", "==", effectiveCoachUid), limit(200))),
        getDocs(query(collection(db, "clients"), where("coachId", "==", effectiveCoachUid), limit(200))).catch(() => ({ docs: [] })),
        getDocs(query(collection(db, "clients"), where("coachIds", "array-contains", effectiveCoachUid), limit(200))).catch(() => ({ docs: [] })),
      ]));
      void clientSnapsPromise.catch(() => {});
      const clientListPromise = clientSnapsPromise.then(clientSnaps => {
      const clientsById = new Map();
      clientSnaps.forEach((snap) => {
        snap.docs.forEach((d) => clientsById.set(d.id, { id: d.id, ...d.data() }));
      });
      const clientList = [...clientsById.values()].sort((a, b) =>
        getClientDisplayName(a).localeCompare(getClientDisplayName(b), "fr", { sensitivity: "base" })
      );
        return clientList;
      });
      const assignmentsPromise = clientListPromise.then(async clientList => {
        const grouped = await groupedPromise;
        if (!readsActive || !load.current()) return { counts: {}, map: {} };
      const counts = {};
      const map = {};
      const clientsToInspect = clientList.filter((clientData) => {
        const count = getCachedAssignedProgramCount(clientData);
        return count == null || count > 0;
      });

      await runLimited(clientsToInspect, async (clientData) => {
        if (!readsActive || !load.current()) return;
        const subSnap = grouped
          ? { docs: (grouped.assignments[clientData.id] || []).map(program => ({ id: program.id, data: () => program })) }
          : await getDocs(collection(db, "clients", clientData.id, "programmes"));
        subSnap.docs.forEach((d) => {
          const prog = d.data() || {};
          const baseId = prog.programId || prog.programID || prog.baseId;
          if (!baseId) return;

          counts[baseId] = (counts[baseId] || 0) + 1;
          if (!map[baseId]) map[baseId] = [];

          map[baseId].push({
            clientId: clientData.id,
            prenom: clientData.prenom || clientData.firstName || "",
            nom: clientData.nom || clientData.lastName || "",
            assignedProgramId: d.id,
            isAuto: isAutoProgramme(prog),
            fallbackName: prettyProgramName(prog),
          });
        });
      }, 24);

        return { counts, map };
      });
      // A template failure must not leave a concurrent read rejection unhandled.
      void assignmentsPromise.catch(() => {});


	      const cachedEntry = force || forceFresh
	        ? null
	        : await restorePageDataCacheEntry(programsPageCacheKey, { ttlMs: PROGRAMS_PAGE_CACHE_TTL_MS });
          if (!load.current()) return;
	      const cached = cachedEntry?.data || null;
	      if (cached) {
	        setProgrammes(cached.programmes || []);
	        setClients(cached.clients || []);
	        setAssignedCounts(cached.assignedCounts || {});
	        setAssignedClientsMap(cached.assignedClientsMap || {});
	        setLoading(false);
            load.cache({ programs: cached.programmes?.length || 0, clients: cached.clients?.length || 0 });
	      } else {
	        setLoading(true);
      }

      const progQ = query(collection(db, "programmes"), where("createdBy", "==", effectiveCoachUid), limit(200));
      const pSnap = await readDashboardTemplates(effectiveCoachUid, {
        request: apiFetch,
          summaries: true,
        fallback: () => getDocs(progQ),
        cachedPrograms: force || forceFresh ? [] : cached?.programmes || [],
      });
      if (!load.current()) return;
      const progs = pSnap.docs.map((d) => ({ ...d.data(), id: d.id }));
      progs.sort((a, b) => getMillis(b) - getMillis(a));
      // Display templates before the independent client queries and histories.
      setProgrammes(progs);
      setLoading(false);
      const clientList = await clientListPromise;
      if (!load.current()) return;
      for (const program of progs) {
        const owner = resolvePreparedClient(program, clientList);
        if (owner) {
          program.preparedForClientName = programClientName(owner);
          program.preparedForClientId = owner.id;
        }
      }
      setClients(clientList);
	      const initialPayload = {
	        programmes: progs,
	        clients: clientList,
	        assignedCounts: cached?.assignedCounts || {},
	        assignedClientsMap: cached?.assignedClientsMap || {},
	        partial: true,
	      };
	      if (!cached) writePageDataCache(programsPageCacheKey, initialPayload);

      const { counts, map } = await assignmentsPromise;

      if (!load.current()) return;
      setProgrammes(progs);
      setClients(clientList);
      setAssignedCounts(counts);
      setAssignmentsReady(true);
      setAssignedClientsMap(map);
	      const nextPayload = {
	        programmes: progs,
	        clients: clientList,
	        assignedCounts: counts,
	        assignedClientsMap: map,
	        partial: false,
	      };
	      writePageDataCache(programsPageCacheKey, nextPayload);
          load.ready({ programs: progs.length, clients: clientList.length });
    } catch (err) {
      readsActive = false;
      if (!load.current()) return;
      load.error();
      console.error("Erreur chargement programmes:", err);
      notify(toast, "dataLoadError", {
        title: t("settings.toasts.update_error", "Erreur de chargement"),
      });
    } finally {
      if (load.current()) setLoading(false);
    }
	  }, [beginPageLoad, forceFresh, toast, effectiveCoachUid, programsPageCacheKey, t, prettyProgramName, isAdmin]);

  useEffect(() => {
    if (!authLoading && effectiveCoachUid) fetchData();
  }, [authLoading, effectiveCoachUid, fetchData]);

  const selectedAssignedClients = useMemo(() => {
    if (!selectedAssignedBaseProgramId) return [];
    const arr = assignedClientsMap[selectedAssignedBaseProgramId] || [];
    return [...arr].sort((a, b) =>
      `${a.prenom} ${a.nom}`.trim().localeCompare(`${b.prenom} ${b.nom}`.trim(), "fr", {
        sensitivity: "base",
      })
    );
  }, [selectedAssignedBaseProgramId, assignedClientsMap]);

  const programSummary = useMemo(() => {
    const assignedPrograms = filteredProgrammes.filter((program) => (assignedCounts[program.id] || 0) > 0).length;
    return {
      total: filteredProgrammes.length,
      assigned: assignedPrograms,
      unassigned: Math.max(0, filteredProgrammes.length - assignedPrograms),
    };
  }, [assignedCounts, filteredProgrammes]);

	  const handleDelete = async (id) => {
	    try {
	      await deleteDoc(doc(db, "programmes", id));
	      const nextProgrammes = programmes.filter((program) => program.id !== id);
	      const nextAssignedCounts = { ...assignedCounts };
	      const nextAssignedClientsMap = { ...assignedClientsMap };
	      delete nextAssignedCounts[id];
	      delete nextAssignedClientsMap[id];
	      const nextPayload = {
	        programmes: nextProgrammes,
	        clients,
	        assignedCounts: nextAssignedCounts,
	        assignedClientsMap: nextAssignedClientsMap,
	      };
	      setProgrammes(nextProgrammes);
	      setAssignedCounts(nextAssignedCounts);
	      setAssignedClientsMap(nextAssignedClientsMap);
	      writePageDataCache(programsPageCacheKey, nextPayload);
	      notify(toast, "programDeleted", {
	        title: t("programs.deletedTitle", "Programme supprimé"),
	        description: t("programs.deletedDescription", "La liste des programmes est à jour."),
	      });
      fetchData();
    } catch (err) {
      console.error("Erreur suppression programme:", err);
      notify(toast, "saveError", {
        title: t("settings.toasts.update_error", "Erreur lors de la suppression"),
        description: "Le programme n'a pas pu être supprimé.",
      });
    }
  };

  const handleDuplicate = async (progId, saveAsTemplate = false) => {
    if (!progId || duplicatingProgramId) return;

    setDuplicatingProgramId(progId);
    try {
      const snap = await getDoc(doc(db, "programmes", progId));
      if (!snap.exists()) {
        notify(toast, "programMissing", {
          title: t("programs.not_found", "Programme introuvable"),
        });
        return;
      }
      const data = snap.data();

      const baseName = prettyProgramName(data);
      const newName = saveAsTemplate ? libraryText[4] : `${baseName} ${t("programBuilder.copySuffix", "(copie)")}`;
      const newRef = doc(collection(db, "programmes"));
      const timestamp = serverTimestamp();

      const duplicate = buildDuplicatedProgramPayload(data, {
          newProgramId: newRef.id,
          sourceProgramId: progId,
          newName,
          timestamp,
          createdBy: effectiveCoachUid || user?.uid || data.createdBy || null,
          clubId: data.clubId || user?.clubId || null,
          clubName: data.clubName || user?.clubName || null,
        });
      await setDoc(newRef, saveAsTemplate ? asReusableTemplate(duplicate) : duplicate);
      if (saveAsTemplate) setLibraryFilter('templates');

      notify(toast, "programDuplicated", {
        title: t("programs.duplicatedTitle", "Programme dupliqué"),
        description: t(
          "programs.duplicatedDescription",
          "Une copie indépendante est prête à être modifiée."
        ),
      });
      await fetchData({ force: true });
    } catch (err) {
      console.error("Erreur duplication programme:", err);
      notify(toast, "saveError", {
        title: t("settings.toasts.update_error", "Erreur lors de la duplication"),
        description: "La copie du programme n'a pas pu être créée.",
      });
    } finally {
      setDuplicatingProgramId(null);
    }
  };

  const closeAssignClientModal = useCallback(() => {
    assignClientModal.onClose();
    setSelectedProgramForAssign(null);
    setSelectedClientId("");
  }, [assignClientModal]);

  const openAssignClientModal = useCallback(
    (program) => {
      setSelectedProgramForAssign(program);
      setSelectedClientId("");
      assignClientModal.onOpen();
    },
    [assignClientModal]
  );

  const handleAssignClient = async () => {
    if (!selectedProgramForAssign?.id || !selectedClientId || !effectiveCoachUid || assignmentBusyRef.current) return;
    assignmentBusyRef.current = true;
    setAssigningClient(true);
    try {
      await confirmOperation(assignmentOperationRef, `${effectiveCoachUid}:${selectedClientId}:${selectedProgramForAssign.id}:${assignmentPlacement}`, () =>
        createProgramAssignmentOperation({
          db, clientId: selectedClientId, programId: selectedProgramForAssign.id, coachId: effectiveCoachUid,
          placement: assignmentPlacement,
          loadProgram: async (transaction) => {
            const tplRef = doc(db, "programmes", selectedProgramForAssign.id);
            const tplSnap = await transaction.get(tplRef);
            if (!tplSnap.exists()) throw new Error(t("programs.not_found", "Programme introuvable"));

            const tpl = tplSnap.data() || {};
            const totalSessions = getSessionCount(tpl);
            const activeWeeks = Math.max(1, Math.min(52, Math.round(Number(tpl.activeWeeks ?? tpl.durationWeeks ?? 4) || 4)));

            return {
              programId: selectedProgramForAssign.id,
              ...tpl,
              fromTemplateId: selectedProgramForAssign.id,
              coachId: effectiveCoachUid,
              createdBy: effectiveCoachUid,
              assignedBy: effectiveCoachUid,
              assignedAt: serverTimestamp(),
              activeWeeks,
              durationWeeks: activeWeeks,
              totalSessions: typeof totalSessions === "number" ? totalSessions : null,
              progress: 0,
              status: "active",
              statut: "en cours",
              origine: "coach-assign",
            };
          },
        })
      );

      notify(toast, "programAssigned", {
        title: t("clientsList.assignModal.successTitle", "Programme assigné"),
        description: t("clientsList.assignModal.successDesc", "Le programme a bien été attribué au client."),
      });

      closeAssignClientModal();
      void fetchData();
    } catch (err) {
      console.error("Assign program to client error:", err);
      notify(toast, "programAssignError", {
        ...(err?.code === "write-previous-confirmed" ? { status: "info" } : {}),
        title: err?.code === "write-previous-confirmed" ? "Opération précédente confirmée" : t("clientsList.assignModal.errorTitle", "Erreur"),
        description: err?.message || t("clientsList.assignModal.errorDesc", "Impossible d’assigner le programme."),
      });
    } finally {
      assignmentBusyRef.current = false;
      setAssigningClient(false);
    }
  };

  if (authLoading || loading) {
    return <AppLoading label={t("common.loading", "Chargement...")} />;
  }

  return (
    <Box data-tour-page="coach-programs" minH="100vh" bg={pageBg}>
      <Container maxW="1180px" px={{ base: 4, md: 6 }} py={{ base: 5, md: 7 }} pb={{ base: 28, md: 7 }}>
      <PageLoadingStatus state={pageLoadState} />
      {pageLoadState.status === "error" && (
        <Button mb={3} onClick={() => fetchData()}>{t("common.retry", "Réessayer")}</Button>
      )}
      <AppSurface data-tour="programs-create" bg={theme.surfaceBg} p={{ base: 4, md: 5 }} mb={{ base: 4, md: 6 }}>
        <Flex align="flex-start" gap={3} minW={0}>
          <PageBackButton fallbackTo="/coach-dashboard" />
          <AppSectionHeader
            flex="1"
            minW={0}
            title={t("myPrograms.titleCoach", "Mes Programmes (Coach)")}
            subtitle={t(
              "programs.subtitle",
              "Retrouve, duplique et consulte rapidement tous tes programmes."
            )}
            headingAs="h1"
            action={(
              <Button
                w={{ base: "full", lg: "auto" }}
                minH="44px" h="auto" py={2} whiteSpace="normal"
                {...theme.primaryButtonProps}
                leftIcon={<AddIcon />}
                onClick={choiceModal.onOpen}
              >
                {t("nav.new_program", "Nouveau programme")}
              </Button>
            )}
            direction={{ base: "column", lg: "row" }}
            align={{ base: "stretch", lg: "center" }}
          />
        </Flex>
      </AppSurface>

      <SimpleGrid data-tour="programs-summary" display={{ base: "grid", md: "none" }} columns={3} spacing={3} mb={4}>
        {[
          {
            label: t("auto.Clients.total", "Total"),
            value: programSummary.total,
          },
          {
            label: t("dashboard.assigned_programs_short", "Assignés"),
            value: assignmentsReady ? programSummary.assigned : "…",
          },
          {
            label: t("programs.toAssign", "À assigner"),
            value: assignmentsReady ? programSummary.unassigned : "…",
          },
        ].map((item) => (
          <Box
            key={item.label}
            minW={0}
            bg={theme.surfaceBgStrong}
            border="1px solid"
            borderColor={borderColor}
            borderRadius="18px"
            p={3}
            boxShadow={softShadow}
          >
            <Text fontSize="sm" color={textMuted} fontWeight="600" overflowWrap="anywhere">
              {item.label}
            </Text>
            <Text mt={1} fontSize="2xl" fontWeight="600" lineHeight="1" color={titleColor}>
              <DashboardCount key={item.value} value={item.value} />
            </Text>
          </Box>
        ))}
      </SimpleGrid>

      {/* Modal de choix */}
      <Modal isOpen={choiceModal.isOpen} onClose={choiceModal.onClose} isCentered>
        <ModalOverlay />
        <ModalContent
          mx={4}
          bg={choiceModalBg}
          color={choiceModalColor}
          border="1px solid"
          borderColor={choiceModalBorder}
          borderRadius="24px"
        >
          <ModalHeader>{t("nav.new", "Nouveau")}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} py={4}>
              <Button
                w="full"
                borderRadius="16px"
                variant="outline"
                leftIcon={<Icon as={MdOutlineFitnessCenter} />}
                borderColor={choiceActionBorder}
                bg={choiceActionBg}
                minH="44px" h="auto" py={3} whiteSpace="normal"
                transition="background-color 0.18s ease, border-color 0.18s ease"
                _hover={{
                  bg: choiceActionHoverBg,
                  borderColor: choiceActionHoverBorder,
                  transform: "none",
                  boxShadow: choiceActionHoverShadow,
                }}
                onClick={() => {
                  choiceModal.onClose();
                  navigate(withAdminCoach("/exercise-bank/program-builder/new"));
                }}
              >
                {t("nav.new_program_manual", "Nouveau programme manuel")}
              </Button>
                <Button
                  isDisabled={!guidedProgramAllowed}
                  variant="outline"
                  w="full"
                  borderRadius="16px"
                  leftIcon={<Icon as={MdAutoAwesome} />}
                  borderColor={choiceActionBorder}
                  bg={choiceActionBg}
                  minH="44px" h="auto" py={3} whiteSpace="normal"
                transition="background-color 0.18s ease, border-color 0.18s ease"
                  _hover={{
                    bg: choiceActionHoverBg,
                    borderColor: choiceActionHoverBorder,
                    transform: "none",
                    boxShadow: choiceActionHoverShadow,
                  }}
                  onClick={() => {
                    choiceModal.onClose();
                    navigate(withAdminCoach("/auto-program-questionnaire"));
                  }}
                >
                  {t("nav.new_program_guided", "Nouveau programme guidé")} <PlanInclusionBadge included={guidedProgramAllowed} />
                </Button>

            </VStack>
          </ModalBody>
        </ModalContent>
      </Modal>

      {/* Modal confirmation suppression */}
      <Modal isOpen={confirmModal.isOpen} onClose={confirmModal.onClose} isCentered>
        <ModalOverlay backdropFilter="blur(6px)" />
        <ModalContent mx={4} bg={cardBg} border="1px solid" borderColor={borderColor} borderRadius="2xl">
          <ModalHeader>{t("settings.modal.confirm_title", "Confirmation")}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text>{t("confirm.delete_program", "Êtes-vous sûr de vouloir supprimer ce programme ?")}</Text>
          </ModalBody>
          <ModalFooter gap={3} flexWrap="wrap">
            <Button variant="outline" minH="44px" h="auto" py={2} whiteSpace="normal" borderRadius="lg" onClick={confirmModal.onClose}>
              {t("common.cancel", "Annuler")}
            </Button>
            <Button
              colorScheme="red"
              minH="44px" h="auto" py={2} whiteSpace="normal"
              borderRadius="lg"
              onClick={() => {
                handleDelete(toDeleteId);
                confirmModal.onClose();
              }}
            >
              {t("common.delete", "Supprimer")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Modal assigné à */}
      <Modal
        isOpen={assignedToModal.isOpen}
        onClose={() => {
          assignedToModal.onClose();
          setSelectedAssignedBaseProgramId(null);
        }}
        isCentered
        size="md"
      >
        <ModalOverlay backdropFilter="blur(6px)" />
        <ModalContent mx={4} bg={cardBg} border="1px solid" borderColor={borderColor} borderRadius="2xl">
          <ModalHeader>{t("dashboard.assigned_to_list", "Assigné à")}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedAssignedClients.length === 0 ? (
              <Text color={textMuted}>
                {t("dashboard.no_assigned_clients", "Aucun client n’a ce programme.")}
              </Text>
            ) : (
              <VStack align="stretch" spacing={2}>
                {selectedAssignedClients.map((c) => (
                  <Box
                    key={`${c.clientId}__${c.assignedProgramId}`}
                    p={3}
                    border="1px solid"
                    borderColor={borderColor}
                    borderRadius="lg"
                    bg={subtleBg}
                    _hover={{ bg: hoverBg }}
                  >
                    <HStack justify="space-between" align="start" spacing={3}>
                      <ChakraLink
                        as={Link}
                        to={`/clients/${c.clientId}`}
                        color={titleColor}
                        overflowWrap="anywhere"
                        onClick={assignedToModal.onClose}
                      >
                        {(c.prenom + " " + c.nom).trim() || t("dashboard.client", "Client")}
                      </ChakraLink>

                      <Button
                        size="sm" minH="44px" flexShrink={0}
                        variant="outline"
                        borderRadius="md"
                        onClick={() => {
                          const fallbackName = c.fallbackName || "";
                          assignedToModal.onClose();
                          setSelectedAssignedBaseProgramId(null);
                          openAssignedProgramForClient({
                            clientId: c.clientId,
                            assignedProgramId: c.assignedProgramId,
                            isAuto: Boolean(c.isAuto),
                            fallbackName,
                          });
                        }}
                      >
                        {t("common.view", "Voir")}
                      </Button>
                    </HStack>
                  </Box>
                ))}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter gap={3} flexWrap="wrap">
            <Button
              variant="outline"
              minH="44px" h="auto" py={2} whiteSpace="normal"
              borderRadius="lg"
              onClick={() => {
                assignedToModal.onClose();
                setSelectedAssignedBaseProgramId(null);
              }}
            >
              {t("common.close", "Fermer")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Modal assigner à un client */}
      <Modal isOpen={assignClientModal.isOpen} onClose={closeAssignClientModal} isCentered>
        <ModalOverlay backdropFilter="blur(6px)" />
        <ModalContent mx={4} bg={cardBg} border="1px solid" borderColor={borderColor} borderRadius="2xl">
          <ModalHeader>{t("assignProgram.title", "Assigner un programme")}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack align="stretch" spacing={4}>
              <Box>
                <Text fontSize="sm" color={textMuted}>
                  {t("form.program", "Programme")}
                </Text>
                <Text fontWeight="600">
                  {selectedProgramForAssign ? prettyProgramName(selectedProgramForAssign) : "—"}
                </Text>
              </Box>
              <Select minH="44px" aria-label={t("clientsList.assignModal.clientPlaceholder", "Sélectionnez un client")}
                placeholder={t("clientsList.assignModal.clientPlaceholder", "Sélectionnez un client")}
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
              >
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {getClientDisplayName(client)}
                  </option>
                ))}
              </Select>
            </VStack>
          <AssignmentPlacement clientId={selectedClientId} value={assignmentPlacement} onChange={setAssignmentPlacement} disabled={assigningClient} />
          </ModalBody>
          <ModalFooter gap={3} flexWrap="wrap">
            <Button variant="outline" minH="44px" h="auto" py={2} whiteSpace="normal" borderRadius="lg" onClick={closeAssignClientModal}>
              {t("common.cancel", "Annuler")}
            </Button>
            <Button
              borderRadius="lg"
              minH="44px" h="auto" py={2} whiteSpace="normal"
              onClick={handleAssignClient}
              isLoading={assigningClient}
              isDisabled={!selectedClientId || clients.length === 0}
            >
              {t("common.assign", "Assigner")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Box
        data-tour="programs-list"
        bg={panelBg}
        p={{ base: 4, md: 5 }}
        borderRadius="22px"
        border="1px solid"
        borderColor={borderColor}
        boxShadow={softShadow}
        // Avoid a full-list live blur during scrolling on older Safari/GPU devices.
      >
        <HStack
          data-tour="programs-search"
          mb={{ base: 4, md: 5 }}
          spacing={3}
          justify="space-between"
          align={{ base: "stretch", md: "center" }}
          flexWrap="wrap"
          flexDirection={{ base: "column", md: "row" }}
        >
          <InputGroup flex={{ md: "1 1 300px" }} minW={0}>
            <InputLeftElement h="44px" pointerEvents="none" color={textMuted}>
              <SearchIcon />
            </InputLeftElement>
            <Input
              minH="44px"
              value={programSearch}
              onChange={(event) => setProgramSearch(event.target.value)}
              placeholder={t("programs.searchPlaceholder", "Rechercher un programme…")}
              aria-label={t("programs.searchPlaceholder", "Rechercher un programme…")}
              bg={subtleBg}
              borderColor={borderColor}
              borderRadius="full"
              pr={programSearch ? 10 : 4}
              _hover={{ borderColor: "blue.300" }}
              _focusVisible={{ borderColor: "blue.400", boxShadow: "0 0 0 1px var(--chakra-colors-blue-400)" }}
            />
            {programSearch && (
              <InputRightElement h="44px" w="44px">
                <IconButton
                  aria-label={t("programs.clearSearch", "Effacer la recherche")}
                  title={t("programs.clearSearch", "Effacer la recherche")}
                  icon={<CloseIcon boxSize={2.5} />}
                  variant="ghost"
                  size="sm" minW="44px" minH="44px"
                  borderRadius="full"
                  onClick={() => setProgramSearch("")}
                />
              </InputRightElement>
            )}
          </InputGroup>
          <Select value={libraryFilter} onChange={event => setLibraryFilter(event.target.value)} aria-label={libraryText[5]} minH="44px" maxW={{ base: 'full', md: '260px' }} borderRadius="full">
            <option value="templates">{libraryText[0]}</option>
            <option value="clients">{libraryText[1]}</option>
            <option value="all">{libraryText[2]}</option>
          </Select>

          {programSearch && (
            <Text fontSize="sm" color={textMuted} whiteSpace="nowrap">
              {t("programs.searchResults", {
                count: filteredProgrammes.length,
                defaultValue: "{{count}} résultat(s)",
              })}
            </Text>
          )}
        </HStack>

        {/* Desktop */}
        {!isMobileProgramsLayout && (
        <Box overflowX="auto">
          <Table variant="simple" size="sm" sx={{ th: { py: 4, px: 3, whiteSpace: "normal" }, td: { py: 4, px: 3, verticalAlign: "top" } }}>
            <Thead>
              <Tr>
                <Th>{t("dashboard.col_name", "Nom")}</Th>
                <Th>{t("client_dash.table.sessions", "Nombre séances")}</Th>
                <Th>{t("dashboard.col_assigned_to", "Assigné à")}</Th>
                <Th>{t("myPrograms.created_on_short", "Créé le")}</Th>
                <Th>{t("dashboard.col_action", "Action")}</Th>
              </Tr>
            </Thead>
            <Tbody ref={resultRef}>
              {filteredProgrammes.length > 0 ? (
                visibleProgrammes.map((p) => {
                  const nbSessions = getSessionCount(p);
                  const nbAssigned = assignmentsReady ? assignedCounts[p.id] || 0 : null;
                  const goalForSubtitle = p.objectifUI || p.objectif || "";
                  const activeWeeksLabel = formatProgramActiveWeeks(p, t);

                  return (
                    <Tr key={p.id} _hover={{ bg: hoverBg }}>
                      <Td minW="180px">
                        <Stack spacing={1} overflowWrap="anywhere">
                          <Text fontWeight="semibold">{prettyProgramName(p)}</Text>
                          {isClientProgram(p) && <Text fontSize="xs" color={textMuted}>{libraryText[1]}{p.preparedForClientName ? ` · ${p.preparedForClientName}` : ''}</Text>}
                          {goalForSubtitle && (
                            <Text fontSize="sm" color={textMuted}>
                              {prettyGoal(goalForSubtitle)}
                            </Text>
                          )}
                          {activeWeeksLabel && (
                            <Text fontSize="xs" color={textMuted}>
                              {getProgramActiveWeeksLabel(t)} : {activeWeeksLabel}
                            </Text>
                          )}
                        </Stack>
                      </Td>

                      <Td>
                        <Badge borderRadius="full" px={2.5} py={1} colorScheme="gray">
                          {nbSessions}
                        </Badge>
                      </Td>

                      <Td>
                        <Badge
                          as="button"
                          minH="44px" px={3} whiteSpace="normal"
                          _focusVisible={{ outline: "2px solid", outlineColor: "actionInk", outlineOffset: "2px" }}
                          cursor={nbAssigned > 0 ? "pointer" : "default"}
                          _hover={nbAssigned > 0 ? { opacity: 0.9 } : undefined}
                          colorScheme="gray"
                          borderRadius="full"
                          onClick={() => {
                            if (nbAssigned == null || nbAssigned <= 0) return;
                            setSelectedAssignedBaseProgramId(p.id);
                            assignedToModal.onOpen();
                          }}
                          title={nbAssigned > 0 ? t("dashboard.see_assigned_list", "Voir la liste") : ""}
                        >
                          {nbAssigned == null ? t("common.loading", "Chargement...") : isClientProgram(p) && nbAssigned === 0 ? draftLabel : `${nbAssigned} ${nbAssigned > 1 ? t("dashboard.clients", "clients") : t("dashboard.client", "client")}`}
                        </Badge>
                      </Td>

                      <Td whiteSpace="nowrap">{formatCreatedAt(p, locale)}</Td>

                      <Td>
                        <Flex gap={2} align="center" flexWrap="wrap" minW="260px" maxW="360px">
                          <Button
                            size="sm" minH="44px" minW="44px" flexShrink={0}
                            variant="outline"
                            borderRadius="full"
                            onClick={() => openBaseProgram(p)}
                          >
                            {t("common.view", "Voir")}
                          </Button>

                          <Button
                            size="sm" minH="44px" minW="44px" flexShrink={0}
                            borderRadius="full"
                            onClick={() => openAssignClientModal(p)}
                          >
                            {t("common.assign", "Assigner")}
                          </Button>

                          {isClientProgram(p) && <Button size="sm" minH="44px" h="auto" py={2} whiteSpace="normal" variant="outline" borderRadius="full" isLoading={duplicatingProgramId === p.id} onClick={() => handleDuplicate(p.id, true)}>{libraryText[3]}</Button>}
                          <IconButton
                            aria-label={t("common.duplicate", "Dupliquer")}
                            icon={<CopyIcon />}
                            isLoading={duplicatingProgramId === p.id}
                            isDisabled={Boolean(duplicatingProgramId) && duplicatingProgramId !== p.id}
                            size="sm" minH="44px" minW="44px" flexShrink={0}
                            variant="outline"
                            borderRadius="full"
                            borderColor={borderColor}
                            onClick={() => handleDuplicate(p.id)}
                          />

                          <IconButton
                            aria-label={t("common.delete", "Supprimer")}
                            icon={<DeleteIcon />}
                            size="sm" minH="44px" minW="44px" flexShrink={0}
                            colorScheme="red"
                            variant="outline"
                            borderRadius="full"
                            onClick={() => {
                              setToDeleteId(p.id);
                              confirmModal.onOpen();
                            }}
                          />
                        </Flex>
                      </Td>
                    </Tr>
                  );
                })
              ) : (
                <Tr>
                  <Td colSpan={5} textAlign="center">
                    {programSearch
                      ? t("programs.noSearchResults", "Aucun programme ne correspond à cette recherche.")
                      : t("programs.empty", "Aucun programme trouvé.")}
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </Box>
        )}

        {/* Mobile */}
        {isMobileProgramsLayout && (
        <Box>
          <VStack ref={resultRef} spacing={3} align="stretch">
            {filteredProgrammes.length > 0 ? (
              visibleProgrammes.map((p) => {
                const nbSessions = getSessionCount(p);
                const nbAssigned = assignmentsReady ? assignedCounts[p.id] || 0 : null;
                const goalForSubtitle = p.objectifUI || p.objectif || "";
                const activeWeeksLabel = formatProgramActiveWeeks(p, t);

                return (
                  <Box
                    key={p.id}
                    bg={theme.surfaceBgStrong}
                    border="1px solid"
                    borderColor={borderColor}
                    borderRadius="24px"
                    p={4}
                    boxShadow={softShadow}
                  >
                    <Text fontWeight="600" fontSize="lg" lineHeight="1.4" overflowWrap="anywhere">
                      {prettyProgramName(p)}
                    </Text>
                    {isClientProgram(p) && <Text fontSize="xs" color={textMuted}>{libraryText[1]}{p.preparedForClientName ? ` · ${p.preparedForClientName}` : ''}</Text>}

                    {goalForSubtitle && (
                      <Text fontSize="sm" color={textMuted} mt={0.5} mb={2}>
                        {prettyGoal(goalForSubtitle)}
                      </Text>
                    )}
                    {activeWeeksLabel && (
                      <Text fontSize="xs" color={textMuted} mt={0.5} mb={2}>
                        {getProgramActiveWeeksLabel(t)} : {activeWeeksLabel}
                      </Text>
                    )}

                    <HStack spacing={2} mb={2} flexWrap="wrap">
                      <Badge borderRadius="full" px={2.5} py={1} colorScheme="gray">
                        {nbSessions}{" "}
                        {nbSessions === 1
                          ? t("form.session", "Séance")
                          : t("client_dash.sessions", "Séances")}
                      </Badge>

                      <Badge
                        as="button"
                        minH="44px" px={3} whiteSpace="normal"
                        _focusVisible={{ outline: "2px solid", outlineColor: "actionInk", outlineOffset: "2px" }}
                        cursor={nbAssigned > 0 ? "pointer" : "default"}
                        _hover={nbAssigned > 0 ? { opacity: 0.9 } : undefined}
                        colorScheme="gray"
                        borderRadius="full"
                        onClick={() => {
                          if (nbAssigned == null || nbAssigned <= 0) return;
                          setSelectedAssignedBaseProgramId(p.id);
                          assignedToModal.onOpen();
                        }}
                        title={nbAssigned > 0 ? t("dashboard.see_assigned_list", "Voir la liste") : ""}
                      >
                        {nbAssigned == null ? t("common.loading", "Chargement...") : isClientProgram(p) && nbAssigned === 0 ? draftLabel : `${nbAssigned} ${nbAssigned > 1 ? t("dashboard.clients", "clients") : t("dashboard.client", "client")}`}
                      </Badge>

                      <Badge variant="subtle" colorScheme="gray" borderRadius="full">
                        {formatCreatedAt(p, locale)}
                      </Badge>
                    </HStack>

                    <Flex gap={2} mt={4} align="stretch" w="full">
                      <Button
                        variant="outline"
                        borderRadius="full"
                        onClick={() => openBaseProgram(p)}
                        flex="1" minW={0} minH="44px" h="auto" py={2}
                        whiteSpace="normal" overflowWrap="anywhere"
                      >
                        {t("common.view", "Voir")}
                      </Button>
                      <Button
                        borderRadius="full"
                        onClick={() => openAssignClientModal(p)}
                        flex="1" minW={0} minH="44px" h="auto" py={2}
                        whiteSpace="normal" overflowWrap="anywhere"
                      >
                        {t("common.assign", "Assigner")}
                      </Button>
                      <Menu placement="bottom-end" isLazy>
                        <MenuButton
                          as={IconButton}
                          aria-label={t("dashboard.col_action", "Action")}
                          icon={<Icon as={MdMoreVert} boxSize={5} />}
                          variant="outline" borderRadius="full"
                          minW="44px" minH="44px" flexShrink={0}
                          isLoading={duplicatingProgramId === p.id}
                        />
                        <Portal>
                          <MenuList maxW="calc(100vw - 32px)" minW="220px" borderRadius="xl" p={1}>
                            {isClientProgram(p) && (
                              <MenuItem minH="44px" whiteSpace="normal" borderRadius="lg"
                                isDisabled={Boolean(duplicatingProgramId)}
                                onClick={() => handleDuplicate(p.id, true)}>
                                {libraryText[3]}
                              </MenuItem>
                            )}
                            <MenuItem icon={<CopyIcon />} minH="44px" borderRadius="lg"
                              isDisabled={Boolean(duplicatingProgramId)}
                              onClick={() => handleDuplicate(p.id)}>
                              {t("common.duplicate", "Dupliquer")}
                            </MenuItem>
                            <MenuDivider />
                            <MenuItem icon={<DeleteIcon />} minH="44px" borderRadius="lg" color="red.500"
                              onClick={() => {
                                setToDeleteId(p.id);
                                confirmModal.onOpen();
                              }}>
                              {t("common.delete", "Supprimer")}
                            </MenuItem>
                          </MenuList>
                        </Portal>
                      </Menu>
                    </Flex>
                  </Box>
                );
              })
            ) : (
              <Text textAlign="center" color={textMuted} py={6}>
                {programSearch
                  ? t("programs.noSearchResults", "Aucun programme ne correspond à cette recherche.")
                  : t("programs.empty", "Aucun programme trouvé.")}
              </Text>
            )}
          </VStack>
        </Box>
        )}
        {programPageCount > 1 && <HStack justify="center" mt={4}>
          <Button data-testid="programs-previous-page" size="sm" minH="44px" variant="outline" isDisabled={currentProgramPage === 0}
            onClick={() => setProgramPage(currentProgramPage - 1)}>{t("calendar.previous", "Préc.")}</Button>
          <Text data-testid="programs-page-number">{currentProgramPage + 1} / {programPageCount}</Text>
          <Button data-testid="programs-next-page" size="sm" minH="44px" variant="outline" isDisabled={currentProgramPage >= programPageCount - 1}
            onClick={() => setProgramPage(currentProgramPage + 1)}>{t("calendar.next", "Suiv.")}</Button>
        </HStack>}
      </Box>
      </Container>
    </Box>
  );
}
