import { clientDisplayName } from "../utils/clientIdentityDisplay";
import { saveSharedClientFields, loadPendingSharedEmail } from "../utils/saveSharedClientFields";
import { canonicalSharedClientFields } from "../utils/sharedClientFields";
import { sharedClientMessage } from "../i18n/sharedClientFields";
import { readClientProfile, profileText, profileLanguage, profileDateInput, profileDateLabel, scopedNutritionBodyReadings } from "../utils/clientProfileRead";
import { localSessionStorage } from "../utils/privateStorage.js";
import { compareMeasurements } from "../utils/measurementOrder";
import ClientOfferOverview from './offers/ClientOfferOverview';
import { CoachClientSessionPacks } from './dashboard/ClubSessionPacks';
// src/components/ClientView.jsx
import {assertProgramSize} from '../utils/safeProgramWrite';
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Grid,
  SimpleGrid,
  Text,
  VStack,
  HStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  FormControl,
  FormLabel,
  Input,
  useColorModeValue,
  useDisclosure,
  Flex,
  Progress,
  Badge,
  Select,
  useToast,
  Wrap,
  WrapItem,
  Divider,
  Spinner,
  Tooltip,
} from "@chakra-ui/react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";
import { db } from "../firebaseConfig";
import {
  doc,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
  getDocsFromCache,
  getDoc,
  query,
  where,
  limit,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  runTransaction,
} from "firebase/firestore";
import AssignmentPlacement from './client/AssignmentPlacement';
import SportViewPreference from './client/SportViewPreference';
import { cycleAssignmentPatch, cycleAssignmentError, recommendedCyclePlacement } from '../utils/cycleAssignment';
import { continuingCyclePlan, displayedCyclePlan, suggestedCycles } from '../utils/trainingCycles';
import { FiEye, FiXCircle, FiCopy } from "react-icons/fi";
import AppLoading from "./ui/AppLoading";
import PageBackButton from "./ui/PageBackButton";
import { AppSurface, AppSectionHeader } from "./ui/AppPrimitives";
import { notify } from "../utils/notify";
import { useAppTheme } from "../styles/appTheme";
import { useAuth } from "../AuthContext";
import useInternalClientNote from "../hooks/useInternalClientNote";
import {
  formatProgramWeekProgress,
  getProgramPlannedSessionTotal,
  getProgramValidatedSessionCount,
} from "../utils/programDuration";
import { resolveClientSnapshotFromIdentifier } from "../utils/clientResolver";
import { hasPlanModule } from "../utils/proPlanAccess";

const SessionComparator = lazy(() => import("./SessionComparator"));
const ClientNutritionSection = lazy(() => import("./ClientNutritionSection"));
import { calculateEntryFfmi, calculateEntryBmi, latestEntryValue } from '../utils/measurementEntry';
import RightDisclosureSummary from './ui/RightDisclosureSummary';
const ClientMeasurementCharts = lazy(() => import("./client/ClientMeasurementCharts"));
const TrainingCycles = lazy(() => import("./client/TrainingCycles"));
const clientViewMemoryCache = new Map();
const warmedProgramRoutes = new Set();

const warmProgramRoute = (clientId, programmeId) => {
  const key = `${clientId || ""}:${programmeId || ""}`;
  if (!clientId || !programmeId || warmedProgramRoutes.has(key)) return;
  warmedProgramRoutes.add(key);
  void import("./ProgramView.jsx");
};

const SUBCOL_PROGRAMMES = "programmes";
const SUBCOL_SESSIONS_DONE = "sessionsEffectuees";
const FIELD_DONE_DATE = "dateEffectuee";
const ASSIGNED_PROGRAMS_VISIBLE_COUNT = 5;
const SUBCOL_DIFFICULTE_NOTES = "difficulté_notes";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();
const todayLocalDate = () => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/* ---------------- utils dates ---------------- */
function toJsDate(x) {
  if (!x) return null;
  if (x?.toDate) return x.toDate();
  if (typeof x === "number") return new Date(x);
  if (typeof x === "string") return new Date(x);
  return x instanceof Date ? x : null;
}

/* ----- Helpers nom de séance ----- */
function directSessionName(s = {}) {
  return (
    s.nomSeance ||
    s.seanceNom ||
    s.titre ||
    s.title ||
    s.nom ||
    s.name ||
    s.sessionName ||
    null
  );
}

function nameFromProgramme(s = {}, prog = {}) {
  const list = Array.isArray(prog?.seances)
    ? prog.seances
    : Array.isArray(prog?.sessions)
    ? prog.sessions
    : null;
  if (!list) return null;

  const idxCandidate = [
    s.seanceIndex,
    s.sessionIndex,
    s.index,
    s.idx,
    s.numeroSeance,
    s.num,
    s.seanceNumero,
  ].find((v) => Number.isInteger(v));

  if (Number.isInteger(idxCandidate) && list[idxCandidate]) {
    const item = list[idxCandidate];
    return item?.name || item?.nom || item?.titre || null;
  }

  if (s.seanceId) {
    const item = list.find(
      (x) =>
        x?.id === s.seanceId ||
        x?.seanceId === s.seanceId ||
        x?._id === s.seanceId
    );
    if (item) return item?.name || item?.nom || item?.titre || null;
  }

  return null;
}

function getSessionName(s, prog) {
  return directSessionName(s) ?? nameFromProgramme(s, prog) ?? null;
}

function getSessionFallbackLabel(s = {}, t = null) {
  const zeroBased = [
    s.sessionIndex,
    s.seanceIndex,
    s.indexSeance,
    s.index,
    s.idx,
  ].find((v) => Number.isFinite(Number(v)));
  if (zeroBased !== undefined) {
    return `${typeof t === "function" ? t("form.session", "Séance") : "Séance"} ${Number(zeroBased) + 1}`;
  }

  const oneBased = [s.numeroSeance, s.num, s.seanceNumero].find((v) =>
    Number.isFinite(Number(v))
  );
  if (oneBased !== undefined) {
    return `${typeof t === "function" ? t("form.session", "Séance") : "Séance"} ${Number(oneBased)}`;
  }

  return typeof t === "function" ? t("form.session", "Séance") : "Séance";
}

function getLastSessionPlayedInfo(prog, t = null) {
  return (prog?.sessionsEffectuees || [])
    .map((s) => {
      const rawDone = s?.[FIELD_DONE_DATE] ?? s?.completedAt ?? s?.validatedAt ?? s?.playedAt ?? s?.date;
      const d = rawDone?.toDate ? rawDone.toDate() : toJsDate(rawDone);
      return d instanceof Date && !isNaN(d)
        ? {
            date: d,
            name: getSessionName(s, prog) || getSessionFallbackLabel(s, t),
          }
        : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.date - a.date)[0] || null;
}

/* --------- Conversions unités --------- */
const kgToLbs = (kg) =>
  kg == null || isNaN(kg) ? "" : +(kg * 2.2046226218).toFixed(1);

const lbsToKg = (lbs) =>
  lbs == null || isNaN(lbs) ? "" : +(lbs / 2.2046226218).toFixed(1);

const cmToFtIn = (cm) => {
  if (cm == null || isNaN(cm) || cm === "") return { ft: "", inch: "" };
  const totalIn = cm / 2.54;
  const ft = Math.floor(totalIn / 12);
  const inch = Math.round(totalIn - ft * 12);
  return { ft, inch };
};

const ftInToCm = (ft, inch) => {
  const f = parseFloat(ft || 0);
  const i = parseFloat(inch || 0);
  const totalIn = f * 12 + i;
  if (!isFinite(totalIn)) return "";
  return +(totalIn * 2.54).toFixed(1);
};

/** ✅ Choisit la bonne date d’assignation/création initiale (affichage secondaire / fallback) */
function pickAssignedDate(p) {
  const origin = String(p?.origine || p?.origin || "").toLowerCase();

  if (origin.includes("coach")) {
    return (
      toJsDate(p?.assignedAt) ||
      toJsDate(p?.assigned_at) ||
      toJsDate(p?.createdAt) ||
      toJsDate(p?.created_at) ||
      null
    );
  }

  if (origin.includes("auto")) {
    return toJsDate(p?.createdAt) || toJsDate(p?.created_at) || null;
  }

  if (
    origin.includes("premium") ||
    origin.includes("achat") ||
    origin.includes("store") ||
    origin.includes("paid")
  ) {
    return (
      toJsDate(p?.purchasedAt) ||
      toJsDate(p?.boughtAt) ||
      toJsDate(p?.order?.createdAt) ||
      toJsDate(p?.createdAt) ||
      null
    );
  }

  return (
    toJsDate(p?.assignedAt) ||
    toJsDate(p?.createdAt) ||
    toJsDate(p?.purchasedAt) ||
    null
  );
}

function getTotalSessionsFromProgrammeDoc(p) {
  if (!p) return 0;
  if (Array.isArray(p.sessions)) return p.sessions.length;
  if (Array.isArray(p.seances)) return p.seances.length;
  if (typeof p.totalSessions === "number") return p.totalSessions;
  if (typeof p.nbSeances === "number") return p.nbSeances;
  return 0;
}

function getCompletedSessionsForProgramme(prog) {
  const totalSessions = Math.max(0, getProgramPlannedSessionTotal(prog));
  const doneCount = getProgramValidatedSessionCount(prog);
  return totalSessions > 0 ? Math.min(doneCount, totalSessions) : doneCount;
}

/* =======================
   ✅ NOM EXACT comme CoachDashboard
   ======================= */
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

const isLegacyAutoName_FIXED = (
  existingName,
  objectifUIKey,
  objectifFallback,
  nbSeances
) => {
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
  if (
    cur === old1 ||
    cur === old2 ||
    cur === old3 ||
    cur === old4 ||
    cur === old5 ||
    cur === old6
  ) {
    return true;
  }

  if (objectifFallback && cur === normalizeNameForCompare(objectifFallback)) return true;
  if (objectifUIKey && cur === normalizeNameForCompare(objectifUIKey)) return true;

  return false;
};

const prettyProgramNameBase = (p) => {
  if (!p) return "—";

  const objectifUiKey = p.objectifUI || "";
  const objectifFallback = p.objectif || "";
  const n = getTotalSessionsFromProgrammeDoc(p) || 1;

  const defaultName = makeDefaultProgramName(objectifUiKey, objectifFallback, n);

  const rawName =
    p.nomProgramme && typeof p.nomProgramme === "string"
      ? p.nomProgramme.trim()
      : p.name && typeof p.name === "string"
      ? p.name.trim()
      : "";

  if (
    rawName &&
    isLegacyAutoName_FIXED(rawName, objectifUiKey, objectifFallback, n)
  ) {
    return defaultName;
  }

  if (rawName) return rawName;

  return defaultName || "—";
};

async function resolveProgrammeDisplayNameFromClientDoc(data, programmeId) {
  const existing = String(data?.nomProgramme || data?.name || "").trim();
  if (existing) return existing;

  const baseId = data?.programId || data?.fromTemplateId || data?.templateId || null;
  if (baseId) {
    try {
      const baseSnap = await getDoc(doc(db, "programmes", baseId));
      if (baseSnap.exists()) return prettyProgramNameBase(baseSnap.data());
    } catch (_) {
      // ignore
    }
  }

  return prettyProgramNameBase(data) || programmeId || "Programme";
}

function normalizePrefetchedProgrammes(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(Boolean)
    .map((programme, index) => {
      const id = programme.id || programme.programmeId || programme.programId || `programme-${index}`;
      const resolvedName =
        String(programme?.nomProgramme || programme?.name || "").trim() ||
        prettyProgramNameBase(programme) ||
        id;
      return {
        ...programme,
        id,
        nomProgramme: resolvedName,
        name: String(programme?.name || "").trim() || resolvedName,
        sessionsEffectuees: Array.isArray(programme?.sessionsEffectuees)
          ? programme.sessionsEffectuees
          : [],
      };
    });
}

/* ---------------- Tri des programmes ---------------- */
function getLastDoneDateFromProgramme(prog) {
  const last = (prog?.sessionsEffectuees || [])
    .map((s) => {
      const raw = s?.[FIELD_DONE_DATE];
      const js = raw?.toDate ? raw.toDate() : toJsDate(raw);
      return js instanceof Date && !isNaN(js) ? js : null;
    })
    .filter(Boolean)
    .sort((a, b) => b - a)[0];

  return last || null;
}

function getProgrammeSortDate(prog) {
  const assigned =
    toJsDate(prog?.assignedAt) ||
    toJsDate(prog?.assigned_at) ||
    null;

  const lastDone = getLastDoneDateFromProgramme(prog);

  const created =
    toJsDate(prog?.createdAt) ||
    toJsDate(prog?.created_at) ||
    null;

  const purchased =
    toJsDate(prog?.purchasedAt) ||
    toJsDate(prog?.boughtAt) ||
    toJsDate(prog?.order?.createdAt) ||
    null;

  const candidates = [assigned, lastDone, created, purchased].filter(
    (d) => d instanceof Date && !isNaN(d)
  );

  if (!candidates.length) return null;
  return candidates.sort((a, b) => b.getTime() - a.getTime())[0];
}

function getProgrammeLastActivityDate(prog) {
  return getProgrammeSortDate(prog);
}

/* ===========================
   ✅ SafeBoundary : évite écran noir
   =========================== */
class SafeBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(err) {
    console.error("[ClientView] SafeBoundary caught error:", err);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <Box p={4} border="1px solid" borderColor="red.200" borderRadius="md">
            <Text fontWeight="600" color="red.500">{i18n.t("auto.ClientView.une_erreur_empeche_l_affichage_du_comparateur", "Une erreur empêche l’affichage du comparateur.")}</Text>
            <Text fontSize="sm" mt={1}>{i18n.t("auto.ClientView.la_page_reste_utilisable_tu_peux_continuer", "(La page reste utilisable, tu peux continuer.)")}</Text>
          </Box>
        )
      );
    }
    return this.props.children;
  }
}

/* ===========================
   ⭐ Stars Preview
   =========================== */
function toStarValue0to5(n) {
  if (n == null || n === "") return 0;
  const x = Number(n);
  if (!isFinite(x)) return 0;
  return Math.max(0, Math.min(5, Math.round(x)));
}

const StarsPreview = ({ value, tooltip }) => {
  const v = toStarValue0to5(value);

  const stars = (
    <HStack spacing={0.5}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Text
          key={i}
          fontSize="md"
          lineHeight="1"
          color={i <= v ? "yellow.400" : "gray.300"}
        >
          ★
        </Text>
      ))}
    </HStack>
  );

  if (!tooltip) return stars;

  return (
    <Tooltip label={tooltip} hasArrow>
      <Box display="inline-block">{stars}</Box>
    </Tooltip>
  );
};

/* ===========================
   Helpers duplication
   =========================== */
function safeDeepClone(value) {
  try {
    return structuredClone(value);
  } catch {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  }
}

function stripRootProgramMeta(data = {}) {
  const {
    
    ...rest
  } = data || {};

  return safeDeepClone(rest);
}

function buildAssignedProgramFromBase({
  baseId,
  baseData,
  finalName,
  clientId,
  clientNom,
}) {
  const sessions = safeDeepClone(
    Array.isArray(baseData?.sessions)
      ? baseData.sessions
      : Array.isArray(baseData?.seances)
      ? baseData.seances
      : []
  );
  const activeWeeks = Math.max(
    1,
    Math.min(52, Math.round(Number(baseData?.activeWeeks ?? baseData?.durationWeeks ?? 4) || 4))
  );

  return {
    ...safeDeepClone(baseData),
    id: baseId,
    nomProgramme: finalName,
    name: finalName,
    programId: baseId,
    fromTemplateId: baseId,
    templateId: baseId,
    origin: "coach-assign",
    origine: "coach-assign",
    source: "duplicate",
    assignedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    assigned_at: serverTimestamp(),
    created_at: serverTimestamp(),
    clientId,
    clientNom,
    sessions,
    seances: safeDeepClone(sessions),
    objectif: baseData?.objectif || baseData?.objectifUI || "",
    objectifUI: baseData?.objectifUI || "",
    activeWeeks,
    durationWeeks: activeWeeks,
    nbSeances: sessions.length || baseData?.nbSeances || baseData?.totalSessions || null,
    totalSessions: sessions.length || baseData?.totalSessions || null,
    progression: 0,
    pourcentageTermine: 0,
  };
}

function GlobalClientView({ onBack } = {}) {
  const { isAdmin, user, hasCoachAccess } = useAuth();
  const { t } = useTranslation();
  const { clientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const toast = useToast();
  const canManageNutrition = isAdmin || (hasCoachAccess && hasPlanModule(user, "nutrition"));

  const initialCachedClientView = clientViewMemoryCache.get(clientId) || {};
  const [client, setClient] = useState(() => location.state?.prefetchedClient || initialCachedClientView.client || null);
  const profileFields = readClientProfile(client || {});
  const programsOnly = client?.sportFollowView === 'programs';
  const [programmes, setProgrammes] = useState(() =>
    normalizePrefetchedProgrammes(
      location.state?.prefetchedProgrammes ||
        location.state?.prefetchedClient?.programmesAssignes ||
        initialCachedClientView.programmes ||
        []
    )
  );
  const [measures, setMeasures] = useState(() => initialCachedClientView.measures || []);
  const [secondaryContentReady, setSecondaryContentReady] = useState(false);
  const [programmeDetailsReady, setProgrammeDetailsReady] = useState(false);
  const [nutritionSummary, setNutritionSummary] = useState(null);
  const isNutritionOnlyClient = programmes.length === 0 && !!(client?.hasNutritionFollowup || client?.nutritionFollowup || (nutritionSummary?.clientId === clientId && nutritionSummary.count > 0));
  const programmesLoadSeqRef = useRef(0);

  const addMeas = useDisclosure();
  const editClient = useDisclosure();
  const confirmDesassign = useDisclosure();
  const compareModal = useDisclosure();

  const [toRemove, setToRemove] = useState(null);
  const [duplicatingId, setDuplicatingId] = useState(null);
  const [isUnassigning, setIsUnassigning] = useState(false);

  const assignProg = useDisclosure();
  const [assignmentPlacement, setAssignmentPlacement] = useState('auto');
  useEffect(() => setAssignmentPlacement('auto'), [assignProg.isOpen, clientId, programsOnly]);
  const assignmentLock = useRef(false);
  const [baseProgrammes, setBaseProgrammes] = useState([]);
  const [loadingBaseProgrammes, setLoadingBaseProgrammes] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [assignForm, setAssignForm] = useState({
    baseProgrammeId: "",
    customName: "",
  });

  const [heightUnit, setHeightUnit] = useState(
    () => localSessionStorage.getItem("unit.height") || "cm"
  );
  const [weightUnit, setWeightUnit] = useState(
    () => localSessionStorage.getItem("unit.weight") || "kg"
  );
  const assignmentCoachUid = useMemo(
    () => searchParams.get("clubAssignCoachId") || searchParams.get("adminCoachId") || client?.coachId || client?.createdBy || "",
    [client?.coachId, client?.createdBy, searchParams]
  );

  const onChangeHeightUnit = (u) => {
    setHeightUnit(u);
    localSessionStorage.setItem("unit.height", u);
  };

  const onChangeWeightUnit = (u) => {
    setWeightUnit(u);
    localSessionStorage.setItem("unit.weight", u);
  };

  const [newMeas, setNewMeas] = useState({
    date: todayLocalDate(),
    taille: "",
    poids: "",
    bmi: "",
    fatMass: "",
    muscleMass: "",
    waterMass: "",
    boneMass: "",
    metabolicAge: "",
    visceralFatScore: "",
  });

  const [savingMeasure, setSavingMeasure] = useState(false);
  const savingMeasureRef = useRef(false);
  const internalNote = useInternalClientNote(clientId, user?.uid);
  const [editData, setEditData] = useState({});
  const [isSavingClient, setIsSavingClient] = useState(false);

  const levelOptions = [
    { value: "Débutant", label: t("clientCreation.levels.beginner", "Débutant") },
    {
      value: "Intermédiaire",
      label: t("clientCreation.levels.intermediate", "Intermédiaire"),
    },
    { value: "Confirmé", label: t("clientCreation.levels.advanced", "Confirmé") },
  ];

  const objectiveOptions = [
    { value: "Prise de masse", label: t("clientCreation.objectives.gain", "Prise de masse") },
    { value: "Perte de poids", label: t("clientCreation.objectives.loss", "Perte de poids") },
    { value: "Force", label: t("clientCreation.objectives.strength", "Force") },
    { value: "Endurance", label: t("clientCreation.objectives.endurance", "Endurance") },
    {
      value: "Remise au sport",
      label: t("clientCreation.objectives.restart", "Remise au sport"),
    },
    { value: "Postural", label: t("clientCreation.objectives.posture", "Postural") },
  ];

  const languageOptions = [
    { value: "Français", label: t("clientCreation.languages.fr", "Français") },
    { value: "English", label: t("clientCreation.languages.en", "English") },
    { value: "Deutsch", label: t("clientCreation.languages.de", "Deutsch") },
    { value: "Italiano", label: t("clientCreation.languages.it", "Italiano") },
    { value: "Español", label: t("clientCreation.languages.es", "Español") },
    { value: "Русский", label: t("clientCreation.languages.ru", "Русский") },
    { value: "العربية", label: t("clientCreation.languages.ar", "العربية") },
  ];

  const heightLabel =
    heightUnit === "cm"
      ? t("stats.fields.height", "Taille (cm)")
      : `${t("stats.fields.height", "Taille").replace(/\s*$begin:math:text$\.\*\?$end:math:text$/, "")} (ft/in)`;

  const weightLabel =
    weightUnit === "kg"
      ? t("stats.fields.weight", "Poids (kg)")
      : `${t("stats.fields.weight", "Poids").replace(/\s*$begin:math:text$\.\*\?$end:math:text$/, "")} (lbs)`;

  /* ------------------ Client ------------------ */
  useEffect(() => {
    if (!clientId) return;
    let active = true;
    const unsub = onSnapshot(doc(db, "clients", clientId), async (snap) => {
      if (!snap.exists()) {
        const resolved = await resolveClientSnapshotFromIdentifier(clientId);
        if (active && resolved?.id && resolved.id !== clientId) {
          navigate(`/clients/${resolved.id}${location.search || ""}`, {
            replace: true,
          });
        }
        return;
      }
      const nextClient = { id: snap.id, ...snap.data() };
      setClient(nextClient);
      clientViewMemoryCache.set(clientId, {
        ...(clientViewMemoryCache.get(clientId) || {}),
        client: nextClient,
      });
    });
    return () => {
      active = false;
      unsub();
    };
  }, [clientId, location.search, navigate]);

  useEffect(() => {
    if (!client) return undefined;
    let timeoutId;
    let idleId;
    const reveal = () => setSecondaryContentReady(true);
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(reveal, { timeout: 1400 });
    } else {
      timeoutId = window.setTimeout(reveal, 350);
    }
    return () => {
      if (idleId) window.cancelIdleCallback?.(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [client]);

  /* ----- Programmes + sessionsEffectuees + dernière note difficulté ----- */
  const reloadProgrammes = async () => {
    const loadSeq = programmesLoadSeqRef.current + 1;
    programmesLoadSeqRef.current = loadSeq;
    const requestedClientId = clientId;
    const programmesRef = collection(db, "clients", requestedClientId, SUBCOL_PROGRAMMES);
    setProgrammeDetailsReady(false);
    let visibleProgrammes = [];
    const publishProgrammes = (rows) => {
      if (loadSeq !== programmesLoadSeqRef.current) return;
      visibleProgrammes = rows;
      setProgrammes(rows);
      clientViewMemoryCache.set(requestedClientId, {
        ...(clientViewMemoryCache.get(requestedClientId) || {}),
        programmes: rows,
      });
    };

    const paintQuickProgrammes = (progSnap) => {
      const cachedRows = normalizePrefetchedProgrammes(
        clientViewMemoryCache.get(requestedClientId)?.programmes ||
          location.state?.prefetchedProgrammes ||
          location.state?.prefetchedClient?.programmesAssignes ||
          []
      );
      const cachedById = new Map(cachedRows.map((programme) => [programme.id, programme]));

      const quickProgrammes = progSnap.docs.map((d) => {
        const data = d.data() || {};
        const cached = cachedById.get(d.id) || {};
        const resolvedName = String(data?.nomProgramme || data?.name || "").trim() || prettyProgramNameBase(data) || d.id;
        return {
          ...cached,
          id: d.id,
          ...data,
          nomProgramme: resolvedName,
          name: String(data?.name || "").trim() || resolvedName,
          sessionsEffectuees: Array.isArray(cached.sessionsEffectuees)
            ? cached.sessionsEffectuees
            : [],
        };
      });

      publishProgrammes(quickProgrammes);
    };

    // Firestore peut mettre plusieurs secondes à établir sa première connexion.
    // Le cache local (ou les données transmises par le tableau de bord) permet
    // d'afficher la fiche immédiatement pendant l'actualisation réseau.
    try {
      const cacheSnap = await getDocsFromCache(programmesRef);
      if (!cacheSnap.empty) paintQuickProgrammes(cacheSnap);
    } catch (_) {
      // Aucun cache disponible sur une première visite.
    }

    let progSnap;
    try {
      progSnap = await getDocs(programmesRef);
    } catch (_) {
      if (loadSeq === programmesLoadSeqRef.current) setProgrammeDetailsReady(true);
      return;
    }

    // Paint the programme cards immediately; detailed histories and ratings
    // continue loading without holding the whole client page hostage.
    paintQuickProgrammes(progSnap);

    const progs = await Promise.all(
      progSnap.docs.map(async (d) => {
        const data = d.data();

        const [sessSnap, notesSnap, resolvedName] = await Promise.all([
          getDocs(
            collection(db, "clients", requestedClientId, SUBCOL_PROGRAMMES, d.id, SUBCOL_SESSIONS_DONE)
          ).catch(() => ({ docs: [] })),
          getDocs(
            collection(db, "clients", requestedClientId, SUBCOL_PROGRAMMES, d.id, SUBCOL_DIFFICULTE_NOTES)
          ).catch(() => ({ docs: [] })),
          resolveProgrammeDisplayNameFromClientDoc(data, d.id),
        ]);
        const sessionsEffectuees = sessSnap.docs.map((docu) => ({
          id: docu.id,
          ...docu.data(),
        }));

        let lastRating = null;
        let lastRatingSessionIndex = null;
        let lastRatingDate = null;

        try {
          const notes = notesSnap.docs
            .map((x) => {
              const r = x.data() || {};
              const created = toJsDate(r.createdAt) || toJsDate(r.timestamp) || null;
              const idx =
                Number.isInteger(r.sessionIndex)
                  ? r.sessionIndex
                  : Number.isInteger(r.seanceIndex)
                  ? r.seanceIndex
                  : Number.isInteger(r.index)
                  ? r.index
                  : null;

              return {
                rating: r.rating,
                createdAt: created,
                sessionIndex: idx,
              };
            })
            .filter((x) => x.rating != null);

          notes.sort((a, b) => {
            const ta = a.createdAt ? a.createdAt.getTime() : -1;
            const tb = b.createdAt ? b.createdAt.getTime() : -1;
            if (tb !== ta) return tb - ta;

            const ia = Number.isInteger(a.sessionIndex) ? a.sessionIndex : -1;
            const ib = Number.isInteger(b.sessionIndex) ? b.sessionIndex : -1;
            return ib - ia;
          });

          const last = notes[0] || null;
          if (last) {
            lastRating = last.rating;
            lastRatingSessionIndex = last.sessionIndex;
            lastRatingDate = last.createdAt;
          }
        } catch (_) {
          // silencieux
        }

        const enrichedProgramme = {
          id: d.id,
          ...data,
          nomProgramme: resolvedName,
          name: String(data?.name || "").trim() || resolvedName,
          sessionsEffectuees,
          __lastRating: lastRating,
          __lastRatingSessionIndex: lastRatingSessionIndex,
          __lastRatingDate: lastRatingDate,
          __detailsLoaded: true,
        };
        publishProgrammes(visibleProgrammes.map(programme =>
          programme.id === d.id ? enrichedProgramme : programme
        ));
        return enrichedProgramme;
      })
    );

    if (loadSeq !== programmesLoadSeqRef.current) return;
    setProgrammes(progs);
    clientViewMemoryCache.set(requestedClientId, {
      ...(clientViewMemoryCache.get(requestedClientId) || {}),
      programmes: progs,
    });
    setProgrammeDetailsReady(true);
  };

  const reloadProgrammesRef = useRef(reloadProgrammes);
  reloadProgrammesRef.current = reloadProgrammes;
  useEffect(() => {
    if (!clientId) return;
    let timer;
    const histories = new Map();
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void reloadProgrammesRef.current().catch(error => console.error("[client programmes] refresh failed", error));
      }, 100);
    };
    // Programme assignments and validations can change on another device while
    // this page stays open. Keep both the cycle and its progress up to date.
    const unsubscribe = onSnapshot(collection(db, "clients", clientId, SUBCOL_PROGRAMMES), snapshot => {
      const ids = new Set(snapshot.docs.map(row => row.id));
      for (const [id, stop] of histories) {
        if (!ids.has(id)) { stop(); histories.delete(id); }
      }
      for (const id of ids) {
        if (histories.has(id)) continue;
        histories.set(id, onSnapshot(collection(db, "clients", clientId, SUBCOL_PROGRAMMES, id, SUBCOL_SESSIONS_DONE),
          refresh, error => console.error("[client sessions] subscription failed", error)));
      }
      refresh();
    }, error => {
      console.error("[client programmes] subscription failed", error);
      refresh();
    });
    window.addEventListener("focus", refresh);
    return () => {
      unsubscribe();
      histories.forEach(stop => stop());
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      programmesLoadSeqRef.current += 1;
    };
  }, [clientId]);

  const sortedProgrammes = useMemo(() => {
    const arr = [...programmes];
    arr.sort((a, b) => {
      const da = getProgrammeSortDate(a)?.getTime() || 0;
      const dbb = getProgrammeSortDate(b)?.getTime() || 0;
      return dbb - da;
    });
    return arr;
  }, [programmes]);

  /* --------------- Mesures --------------- */
  useEffect(() => {
    if (!clientId) return;
    const unsub = onSnapshot(collection(db, "clients", clientId, "measurements"), (snap) => {
      const arr = snap.docs
        .map((d) => {
          const r = d.data({serverTimestamps: "estimate"});
          [
            "taille",
            "poids",
            "fatMass",
            "muscleMass",
            "waterMass",
            "boneMass",
            "metabolicAge",
            "visceralFatScore",
            "bmi",
          ].forEach((f) => {
            if (r[f] != null && typeof r[f] !== "number") r[f] = parseFloat(r[f]);
          });
          const date = r.date?.toDate ? r.date.toDate().toISOString().split("T")[0] : r.date;
          return date ? { ...r, id: d.id, date } : null;
        })
        .filter(Boolean)
        .sort(compareMeasurements);
      setMeasures(arr);
      clientViewMemoryCache.set(clientId, {
        ...(clientViewMemoryCache.get(clientId) || {}),
        measures: arr,
      });
    });
    return unsub;
  }, [clientId]);

  /* ------------------ Handlers ------------------ */
  const handleAdd = async () => {
    if (savingMeasureRef.current || !newMeas.date) return;
    savingMeasureRef.current = true;
    setSavingMeasure(true);
    try {
      const numeric = {};
      for (const field of ['taille','poids','fatMass','muscleMass','waterMass','boneMass','metabolicAge','visceralFatScore']) {
        const raw = newMeas[field];
        numeric[field] = raw === '' || raw == null ? null : Number(String(raw).replace(',','.'));
        if (numeric[field] != null && (!Number.isFinite(numeric[field]) || numeric[field] < 0)) throw new Error(t('common.invalidValue','Valeur invalide'));
      }
      await addDoc(collection(db, "clients", clientId, "measurements"), {
        date:newMeas.date, ...numeric, bmi:calculateEntryBmi(numeric.taille,numeric.poids), timestamp:serverTimestamp(), recordedAtMs:Date.now(),
      });
      addMeas.onClose();
    } catch(error) {
      toast({status:'error',title:t('common.error','Erreur'),description:error.message});
    } finally {
      savingMeasureRef.current=false;
      setSavingMeasure(false);
    }
  };

  const sharedBaseline = useRef({});
  const recoverySequence = useRef(0);
  const [emailRecovery, setEmailRecovery] = useState(false);
  const recoveryScope = `${user?.uid || ''}:${user?.role || ''}:${user?.clubId || ''}:${clientId}:${hasCoachAccess}:${isAdmin}`;
  const recoveryScopeRef = useRef(recoveryScope); recoveryScopeRef.current = recoveryScope;
  useEffect(() => { if (!editClient.isOpen) recoverySequence.current += 1; }, [editClient.isOpen]);
  useEffect(() => () => { recoverySequence.current += 1; }, [recoveryScope]);
  const [editSnapshot, setEditSnapshot] = useState({});
  const editProfile = readClientProfile(editSnapshot);
  const openClientEditor = () => {
    sharedBaseline.current = canonicalSharedClientFields(client || {});
    const sequence = ++recoverySequence.current;
    setEmailRecovery(false);
    void loadPendingSharedEmail(clientId).then(operation => {
      if (sequence !== recoverySequence.current || recoveryScopeRef.current !== recoveryScope || !operation) return;
      sharedBaseline.current = {...sharedBaseline.current, email:operation.expectedEmail};
      setEditData(previous => Object.hasOwn(previous, 'email') ? previous : {...previous, email:operation.email});
      setEmailRecovery(true);
    }).catch(() => {});
    setEditSnapshot(client || {});
    setEditData({});
    editClient.onOpen();
  };

  const handleEdit = async ({ forceEmail = false } = {}) => {
    if (isSavingClient) return;
    try {
      const newEmail = normalizeEmail(editData.email ?? sharedBaseline.current.email);
      const aliases = { prenom:'firstName', nom:'lastName', email:'email', dateNaissance:'birthDate',
        sexe:'gender', langue:'preferredLang', taille:'heightCm', poids:'weightKg' };
      const draft = Object.fromEntries(Object.entries(editData).filter(([key]) => aliases[key]).map(([key,value]) => [aliases[key],value]));
      const extraPatch = Object.fromEntries(Object.entries(editData).filter(([key]) => !aliases[key] && !['internalNote','notes','settings'].includes(key)));
      setIsSavingClient(true);
      const result = await saveSharedClientFields({ clientId, baseline: sharedBaseline.current,
        draft, extraPatch, explicitEmail: true, forceEmail,
        onProfileSaved: profile => { sharedBaseline.current = profile; },
      });

      if (editData.internalNote !== undefined) await internalNote.save(editData.internalNote);
      setEditData({});
      editClient.onClose();

      if (result.emailSent) {
        notify(toast, "clientInviteSent", {
          title: t("clientView.inviteSent", "Invitation envoyée"),
          description: t("clientView.inviteSentDesc", {
            email: newEmail,
            defaultValue: `Une invitation d’activation a été envoyée à ${newEmail} pour créer son mot de passe.`,
          }),
        });
      } else if (result.emailAttempted || result.emailDelivery === "activation-link-generated") {
        notify(toast, "saveSuccess", {
          status: "warning",
          title: t("profile.actions.saved", "Modifications enregistrées"),
          description: result.emailWarning
            ? t(
                "clientView.inviteWarningDesc",
                "Les informations sont enregistrées, mais l’e-mail d’accès n’a pas pu partir : {{error}}",
                { error: result.emailWarning }
              )
            : t(
                "clientView.inviteNotSentDesc",
                "Les informations sont enregistrées, mais l’e-mail d’accès n’a pas pu être envoyé automatiquement."
              ),
          duration: 5200,
        });
      } else {
        notify(toast, "saveSuccess", {
          title: t("profile.actions.saved", "Modifications enregistrées"),
        });
      }
    } catch (e) {
      console.error(e);
      notify(toast, "saveError", {
        title: t("errors.saveFailed", "Échec de l’enregistrement"),
        description: e?.data?.error === "client-profile-conflict" ? sharedClientMessage(i18n.language, "conflict")
          : e?.data?.error === "client-email-update-pending" ? sharedClientMessage(i18n.language, "pendingEmail") : undefined,
      });
    } finally {
      setIsSavingClient(false);
    }
  };

  const handleConfirm = async () => {
    if (!toRemove || !clientId) return;

    setIsUnassigning(true);
    const removedProg = programmes.find((p) => p.id === toRemove) || null;

    setProgrammes((prev) =>
      Array.isArray(prev) ? prev.filter((p) => p.id !== toRemove) : prev
    );

    try {
      await deleteDoc(doc(db, "clients", clientId, SUBCOL_PROGRAMMES, toRemove));

      const templateId =
        removedProg?.programId || removedProg?.fromTemplateId || removedProg?.templateId || null;

      if (templateId) {
        try {
          await updateDoc(doc(db, "programmes", templateId), {
            assignedClients: arrayRemove(clientId),
            assignedClientIds: arrayRemove(clientId),
          });
        } catch (_) {}
      }

      notify(toast, "saveSuccess", {
        title: t("clientView.unassign", "Désassigner"),
        description: "Le programme n'est plus assigné à ce client.",
      });
    } catch (e) {
      console.error("[ClientView] unassign error:", e);
      notify(toast, "saveError", {
        title: t("errors.saveFailed", "Échec de l’enregistrement"),
        description: t("errors.tryAgain", "Réessaie dans quelques secondes."),
      });
      try {
        await reloadProgrammes();
      } catch (err) {
        console.error("[ClientView] reload after unassign failed:", err);
      }
    } finally {
      setToRemove(null);
      confirmDesassign.onClose();
      setIsUnassigning(false);
    }
  };

  /* ---------- Dupliquer un programme ---------- */
  const duplicateProgramme = async (programmeId) => {
    try {
      setDuplicatingId(programmeId);

      const srcRef = doc(db, "clients", clientId, SUBCOL_PROGRAMMES, programmeId);
      const snap = await getDoc(srcRef);

      if (!snap.exists()) {
        notify(toast, "programMissing", {
          title: t("programs.empty", "Programme introuvable"),
        });
        return;
      }

      const src = snap.data() || {};
      const linkedBaseId =
        src?.programId || src?.fromTemplateId || src?.templateId || null;

      let rootSourceData = null;

      if (linkedBaseId) {
        try {
          const baseSnap = await getDoc(doc(db, "programmes", linkedBaseId));
          if (baseSnap.exists()) {
            rootSourceData = baseSnap.data();
          }
        } catch (_) {
          // ignore
        }
      }

      const sourceForRoot = rootSourceData || src;
      const baseName = prettyProgramNameBase(sourceForRoot || src);
      const newName = `${baseName} (${t("common.copy", "copie")})`;

      // 1) créer une NOUVELLE base /programmes avec un nouvel ID Firestore
      const cleanRoot = stripRootProgramMeta(sourceForRoot);
      const clonedRootSessions = safeDeepClone(
        Array.isArray(sourceForRoot?.sessions)
          ? sourceForRoot.sessions
          : Array.isArray(sourceForRoot?.seances)
          ? sourceForRoot.seances
          : []
      );

      const rootPayload = {
        ...cleanRoot,
        nomProgramme: newName,
        name: newName,
        sessions: clonedRootSessions,
        createdAt: serverTimestamp(),
        duplicatedAt: serverTimestamp(),
        duplicatedFrom: programmeId,
        duplicatedBaseId: linkedBaseId || null,
        source: "duplicate",
      };

      delete rootPayload.seances;
      assertProgramSize(rootPayload);
      const newBaseRef = doc(collection(db, "programmes"));
      const newBaseId = newBaseRef.id;

      // important : réécrire le champ interne id avec le NOUVEL ID

      // 2) créer la nouvelle assignation client qui pointe vers CE nouveau programme
      const fullName = clientDisplayName(client) || null;

      const assignedPayload = buildAssignedProgramFromBase({
        baseId: newBaseId,
        baseData: {
          ...safeDeepClone(cleanRoot),
          id: newBaseId,
          nomProgramme: newName,
          name: newName,
          sessions: clonedRootSessions,
          seances: safeDeepClone(clonedRootSessions),
        },
        finalName: newName,
        clientId,
        clientNom: fullName,
      });

      const newAssignedRef = doc(collection(db, "clients", clientId, SUBCOL_PROGRAMMES));
      const duplicateAssignment = {
          ...assignedPayload,
          duplicatedFrom: programmeId,
          duplicatedFromProgramId: linkedBaseId || null,
          duplicatedAt: serverTimestamp(),
        };
      delete duplicateAssignment.seances;
      assertProgramSize({...rootPayload,id:newBaseId},newBaseRef.path);
      assertProgramSize({...duplicateAssignment,id:newAssignedRef.id},newAssignedRef.path);
      await runTransaction(db,async transaction=>{
        transaction.set(newBaseRef,{...rootPayload,id:newBaseId});
        transaction.set(newAssignedRef,{...duplicateAssignment,id:newAssignedRef.id});
      });

      // pareil ici : le champ interne id doit matcher le nouveau doc client

      notify(toast, "programDuplicated", {
        title: t("common.duplicate", "Dupliquer"),
      });

      await reloadProgrammes();
    } catch (e) {
      console.error("[ClientView] duplicateProgramme error:", e);
      notify(toast, "saveError", {
        title: t("errors.saveFailed", "Échec de l’enregistrement"),
      });
    } finally {
      setDuplicatingId(null);
    }
  };

  /* =============================
     ✅ Assignation directe programme
     ============================= */
  const loadBaseProgrammes = async () => {
    try {
      setLoadingBaseProgrammes(true);
      const snaps = assignmentCoachUid
        ? await Promise.all([
            getDocs(query(collection(db, "programmes"), where("createdBy", "==", assignmentCoachUid), limit(300))),
            getDocs(query(collection(db, "programmes"), where("coachId", "==", assignmentCoachUid), limit(300))).catch(() => ({ docs: [] })),
          ])
        : [await getDocs(collection(db, "programmes"))];
      const docsById = new Map();
      snaps.forEach((snap) => snap.docs.forEach((docSnap) => docsById.set(docSnap.id, docSnap)));
      const list = [...docsById.values()]
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((p) => p?.isTemplate !== false)
        .map((p) => ({ ...p, __label: prettyProgramNameBase(p) }))
        .sort((a, b) => String(a.__label || "").localeCompare(String(b.__label || "")));
      setBaseProgrammes(list);
    } catch (e) {
      console.error("[ClientView] loadBaseProgrammes error:", e);
      notify(toast, "dataLoadError", {
        title: t("errors.loadFailed", "Erreur de chargement"),
        description: t("errors.tryAgain", "Réessaie dans quelques secondes."),
      });
    } finally {
      setLoadingBaseProgrammes(false);
    }
  };

  useEffect(() => {
    if (!assignProg.isOpen) return;
    loadBaseProgrammes();
  }, [assignProg.isOpen, assignmentCoachUid]);

  const handleAssignProgramme = async () => {
    if (!clientId || assignmentLock.current || (assignmentPlacement !== 'separate' && !programmeDetailsReady)) return;
    const baseId = assignForm.baseProgrammeId;
    if (!baseId) {
      notify(toast, "programAssignMissing", {
        title: t("errors.missingField", "Champ manquant"),
        description: t("clientView.selectProgram", "Sélectionne un programme à assigner."),
      });
      return;
    }

    try {
      assignmentLock.current = true;
      setAssigning(true);

      const baseSnap = await getDoc(doc(db, "programmes", baseId));
      if (!baseSnap.exists()) {
        notify(toast, "programMissing", {
          title: t("errors.notFound", "Introuvable"),
          description: t("clientView.programNotFound", "Le programme sélectionné n’existe pas."),
        });
        return;
      }

      const base = baseSnap.data();
      const baseName = prettyProgramNameBase(base);
      const finalName =
        (assignForm.customName || "").trim() ||
        baseName ||
        t("myPrograms.untitled", "Programme");

      const fullName = clientDisplayName(client) || null;

      const baseSessions = Array.isArray(base?.sessions)
        ? base.sessions
        : Array.isArray(base?.seances)
        ? base.seances
        : [];

      const clonedSessions = safeDeepClone(baseSessions || []);
      const activeWeeks = Math.max(
        1,
        Math.min(52, Math.round(Number(base?.activeWeeks ?? base?.durationWeeks ?? 4) || 4))
      );

      const clientProgPayload = {
        nomProgramme: finalName,
        name: finalName,
        id: baseId,
        programId: baseId,
        fromTemplateId: baseId,
        templateId: baseId,
        origin: "coach",
        origine: "coach",
        assignedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        assigned_at: serverTimestamp(),
        created_at: serverTimestamp(),
        clientId,
        excludeFromCyclePlanning: assignmentPlacement === 'separate',
        clientNom: fullName,
        sessions: clonedSessions,
        ...(base.cycleType ? { cycleType: base.cycleType } : {}),
        ...(base.cyclePreparation ? { cyclePreparation: base.cyclePreparation } : {}),
        objectif: base?.objectif || base?.objectifUI || "",
        objectifUI: base?.objectifUI || "",
        activeWeeks,
        durationWeeks: activeWeeks,
        nbSeances: clonedSessions.length || base?.nbSeances || base?.totalSessions || null,
        totalSessions: clonedSessions.length || base?.totalSessions || null,
        createdBy: assignmentCoachUid || base?.createdBy || client?.coachId || client?.createdBy || null,
        coachId: assignmentCoachUid || base?.coachId || client?.coachId || client?.createdBy || null,
        assignedBy: assignmentCoachUid || base?.createdBy || client?.coachId || client?.createdBy || null,
        clubId: client?.clubId || base?.clubId || "",
      };

      const newRef = doc(collection(db, "clients", clientId, SUBCOL_PROGRAMMES));
      const now = new Date();
      const suggestion = { start: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`, cycles: suggestedCycles(() => crypto.randomUUID()), revision: 0 };
      const proposedPlan = displayedCyclePlan(client.trainingPlan, continuingCyclePlan(client, programmes, suggestion));
      await runTransaction(db, async transaction => {
        const clientRef = doc(db, 'clients', clientId);
        const current = await transaction.get(clientRef);
        if (!current.exists()) throw new Error('client-missing');
        const choice = assignmentPlacement === 'auto' ? recommendedCyclePlacement({ ...client, trainingPlan: proposedPlan }) : assignmentPlacement;
        const patch = cycleAssignmentPatch(current.data(), newRef.id, choice, proposedPlan, client.trainingPlan?.revision || 0, { ...base, templateId: baseId });
        const assignment={...clientProgPayload,id:newRef.id};
        if(Array.isArray(assignment.sessions))delete assignment.seances;
        assertProgramSize(assignment,newRef.path);
        transaction.set(newRef, assignment);
        transaction.update(clientRef, { ...patch, programmes: arrayUnion(newRef.id), updatedAt: serverTimestamp() });
      });

      try {
        await updateDoc(doc(db, "programmes", baseId), {
          assignedClients: arrayUnion(clientId),
          assignedClientIds: arrayUnion(clientId),
          lastAssignedAt: serverTimestamp(),
        });
      } catch (_) {}

      notify(toast, "programAssigned", {
        title: t("clientView.assigned", "Programme assigné"),
      });

      assignProg.onClose();
      setAssignForm({ baseProgrammeId: "", customName: "" });
      setAssignmentPlacement('auto');

      await reloadProgrammes();
    } catch (e) {
      console.error("[ClientView] assign error:", e);
      notify(toast, "programAssignError", {
        title: t("errors.saveFailed", "Échec de l’enregistrement"),
        description: cycleAssignmentError(e, i18n.resolvedLanguage || i18n.language) || t("errors.tryAgain", "Réessaie dans quelques secondes."),
      });
    } finally {
      assignmentLock.current = false;
      setAssigning(false);
    }
  };

  /* --------- Stats globales + dernière séance --------- */
  let nbTerminees = 0;
  let nbTotalSessions = 0;
  let lastGlobal = null;

  programmes.forEach((prog) => {
    const totalSessions = getProgramPlannedSessionTotal(prog);
    nbTotalSessions += totalSessions;

    const sessionsEff = prog.sessionsEffectuees || [];
    const doneThisProg = getCompletedSessionsForProgramme(prog);

    sessionsEff.forEach((s) => {
      const rawDone = s?.[FIELD_DONE_DATE];
      const d = rawDone?.toDate ? rawDone.toDate() : toJsDate(rawDone);

      if (d instanceof Date && !isNaN(d)) {
        if (!lastGlobal || d > lastGlobal.date) {
          lastGlobal = { date: d, name: getSessionName(s, prog) || undefined };
        }
      }
    });

    nbTerminees += doneThisProg;
  });

  const percentDone = nbTotalSessions
    ? Math.min(100, Math.round((nbTerminees / nbTotalSessions) * 100))
    : 0;

  const weekAgo = Date.now() - 7 * 86400000;
  let sessWeek = 0;
  programmes.forEach((prog) => {
    (prog.sessionsEffectuees || []).forEach((s) => {
      const rawDone = s?.[FIELD_DONE_DATE];
      const d = rawDone?.toDate ? rawDone.toDate() : toJsDate(rawDone);
      if (d instanceof Date && !isNaN(d) && d.getTime() >= weekAgo) sessWeek++;
    });
  });

  const openNewMeasure = () => {
    const read = (source, field) => {
      const raw = source?.[field] ?? source?.[field === 'taille' ? 'height' : 'weight'];
      return raw == null || raw === '' ? null : Number(String(raw).replace(',','.'));
    };
    setNewMeas({date:todayLocalDate(), taille:latestEntryValue(measures,client,null,read,'taille')??'',
      poids:latestEntryValue(measures,client,null,read,'poids')??'',
      bmi:'',fatMass:'',muscleMass:'',waterMass:'',boneMass:'',metabolicAge:'',visceralFatScore:''});
    addMeas.onOpen();
  };
  const entryBmi = calculateEntryBmi(newMeas.taille,newMeas.poids);

  const theme = useAppTheme();
  const pageBg = theme.pageBg;
  
  
  
  const muted = theme.mutedText;
  const lineStroke = useColorModeValue("#3182CE", "#90CDF4");
  const panelBg = theme.surfaceBg;
  const panelBorder = theme.borderColor;
  const subtlePanelBg = theme.surfaceSoft;
  const tableHeaderBg = useColorModeValue("#edf2f7", "#1a2232");
  const shadow = useColorModeValue(
    "0 22px 70px rgba(15,23,42,0.08)",
    "0 22px 70px rgba(0,0,0,0.28)"
  );


  const comparatorKey = useMemo(
    () => (sortedProgrammes || []).map((p) => p.id).join("|") || "empty",
    [sortedProgrammes]
  );

  if (!client) {
    return <AppLoading label={t("common.loading", "Chargement...")} />;
  }

  return (
    <Box minH="100vh" bg={pageBg} px={{ base: 4, md: 6 }} py={{ base: 5, md: 7 }} pb={{ base: 28, md: 7 }}>
      <Box maxW="1180px" mx="auto" minW={0} sx={{ '& .chakra-button': { minHeight: '44px', height: 'auto', whiteSpace: 'normal', paddingTop: 2, paddingBottom: 2 }, '& .chakra-select': { minHeight: '44px' }, '& .chakra-modal__footer': { flexWrap: 'wrap', gap: 3 } }}>
      <AppSurface p={{ base: 4, md: 5 }} mb={5}>
        <Flex align="flex-start" gap={3}>
          <PageBackButton label={onBack ? "Retour à la gestion du client" : t("common.back", "Retour")} onClick={onBack || (() => navigate(-1))} />
          <AppSectionHeader
            flex="1" minW={0}
            headingAs="h1"
            title={clientDisplayName(client)}
            action={<Button size="sm" variant="outline" borderRadius="full" onClick={openClientEditor}>{t("clientView.editClient", "Modifier client")}</Button>}
          />
        </Flex>
      </AppSurface>
      <AppSurface p={{ base: 4, md: 5 }} mb={5}>
        <Box>
        <Text as="h2" fontWeight="600" fontSize="md">{t("clientFollowList.details", "Détails")}</Text>
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} mt={4} spacing={4}>
          {[
            [t("profile.labels.email", "Email"), client?.email || "—"],
            [t("profile.labels.phone", "Téléphone"), client?.telephone || "—"],
            [t("clientCreation.birthDate", "Date de naissance"), profileDateLabel(profileFields.birthDate, i18n.resolvedLanguage || i18n.language) || "—"],
            [t("clientCreation.level", "Niveau"), profileText(profileFields.level) || "—"],
            ...(profileFields.goal ? [[t("autoQ.goal", "Objectif"), profileText(profileFields.goal)]] : []),
            ...(client?.sexe ? [[t("clientCreation.gender", "Sexe"), client.sexe]] : []),
          ].map(([label, value]) => (
            <Box key={label} minW={0}>
              <Text fontSize="xs" color={muted} mb={1}>{label}</Text>
              <Text fontSize="sm" fontWeight="500" overflowWrap="anywhere">{value}</Text>
            </Box>
          ))}
        </SimpleGrid>
        {(internalNote.text?.trim() || client?.notes?.trim()) && <Box as="details" mt={3}>
          <RightDisclosureSummary display="inline-flex" gap={2} py={1} fontSize="sm" fontWeight="600">{t("clientCreation.notes", "Notes")}</RightDisclosureSummary>
          <Box pt={2} fontSize="sm">
            {internalNote.text?.trim() && <>
              <Text color={muted} fontSize="xs" mb={1}>{t("clientView.internalNotes.privacy")}</Text>
              <Text whiteSpace="pre-wrap" overflowWrap="anywhere">{internalNote.text}</Text>
            </>}
            {client?.notes?.trim() && <Box mt={internalNote.text ? 3 : 0}>
              <Text color={muted} fontSize="xs">{t("clientView.internalNotes.shared")}</Text>
              <Text whiteSpace="pre-wrap" overflowWrap="anywhere">{client.notes}</Text>
            </Box>}
          </Box>
        </Box>}
        </Box>
      </AppSurface>

      <Box mb={5} display={isNutritionOnlyClient ? 'none' : undefined}>
      <Text color={muted} fontSize="sm" mb={3}>{t('clientView.globalProgress', 'Progression globale')}</Text>
      <Progress
        value={percentDone}
        size="sm"
        borderRadius="full"
        mb={4}
        aria-label={t('clientView.globalProgress', 'Progression globale')}
        sx={{ '& > div': { background: 'linear-gradient(90deg, #2563ff, #00b5e2)' } }}
      />
      <Grid templateColumns={{ base: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }} gap={{ base: 2, md: 3 }} mb={3}>
        <Box bg={panelBg} border="1px solid" borderColor={panelBorder} p={{ base: 3, md: 4 }} borderRadius="22px" boxShadow={shadow} textAlign="center">
          <Text fontSize={{ base: "xs", md: "sm" }} color={muted} fontWeight="600" overflowWrap="anywhere">
            {t("clientView.totalPrograms", "Total programmes")}
          </Text>
          <Text fontSize={{ base: "2xl", md: "xl" }} fontWeight="600" lineHeight="1.1">
            {programmes.length}
          </Text>
        </Box>

        <Box bg={panelBg} border="1px solid" borderColor={panelBorder} p={{ base: 3, md: 4 }} borderRadius="22px" boxShadow={shadow} textAlign="center">
          <Text fontSize={{ base: "xs", md: "sm" }} color={muted} fontWeight="600" overflowWrap="anywhere">
            {t("clientView.percentCompleted", "% terminé")}
          </Text>
          <Text fontSize={{ base: "2xl", md: "xl" }} fontWeight="600" lineHeight="1.1">
            {percentDone} %
          </Text>
        </Box>

        <Box bg={panelBg} border="1px solid" borderColor={panelBorder} p={{ base: 3, md: 4 }} borderRadius="22px" boxShadow={shadow} textAlign="center">
          <Text fontSize={{ base: "xs", md: "sm" }} color={muted} fontWeight="600" overflowWrap="anywhere">
            {t("clientView.sessionsPerWeek", "Séances / sem.")}
          </Text>
          <Text fontSize={{ base: "2xl", md: "xl" }} fontWeight="600" lineHeight="1.1">
            {sessWeek}
          </Text>
        </Box>

        <Box bg={panelBg} border="1px solid" borderColor={panelBorder} p={{ base: 3, md: 4 }} borderRadius="22px" boxShadow={shadow} textAlign="center">
          <Text fontSize={{ base: "xs", md: "sm" }} color={muted} fontWeight="600" overflowWrap="anywhere">
            {t("clientView.lastShort", "Dern. séance")}
          </Text>
          <Text fontSize={{ base: "lg", md: "xl" }} fontWeight="600" lineHeight="1.1">
            {lastGlobal ? lastGlobal.date.toLocaleDateString() : "—"}
          </Text>
          {lastGlobal?.name && (
            <Text mt={1} fontSize="xs" color={muted} overflowWrap="anywhere" title={lastGlobal.name}>
              {lastGlobal.name}
            </Text>
          )}
        </Box>
      </Grid>
      </Box>

      {hasCoachAccess && client && <ClientOfferOverview uid={user?.uid} clientId={clientId} programmes={programmes}/>}
      {hasCoachAccess && client && user?.clubId && (client.coachUid || client.coachId) === user?.uid && <CoachClientSessionPacks clientId={clientId}/> }
      {(isAdmin || hasCoachAccess) && client && !isNutritionOnlyClient && <SportViewPreference key={clientId} clientId={clientId} value={programsOnly ? 'programs' : 'cycles'} />}
      {(isAdmin || hasCoachAccess) && client && !isNutritionOnlyClient && !programsOnly && <Suspense fallback={null}>
        <TrainingCycles key={clientId} clientId={clientId} client={client} programmes={programmes} programmesReady={programmeDetailsReady} coachId={assignmentCoachUid || user?.uid} />
      </Suspense>}
      {!(isAdmin || hasCoachAccess) && <Box
        bg={panelBg}
        border="1px solid"
        borderColor={panelBorder}
        p={4}
        borderRadius="22px"
        boxShadow={shadow}
        mb={6}
      >
        <Flex justify="space-between" align="center" mb={2}>
          <Text fontWeight="600">{t("clientView.globalProgress", "Progression globale")}</Text>
          <Text fontSize="sm" color={muted}>
            {nbTerminees}/{nbTotalSessions} {t("dashboard.sessions", "Séances")}
          </Text>
        </Flex>
        <Progress value={percentDone} size="sm" borderRadius="full" />
      </Box>}
      {/* Programmes */}
      <Box
        display={isNutritionOnlyClient ? 'none' : undefined}
        as={programsOnly ? 'section' : 'details'}
        bg={panelBg}
        border="1px solid"
        borderColor={panelBorder}
        mb={4}
        p={{ base: 4, md: 6 }}
        borderRadius="22px"
        boxShadow={shadow}
        w="100%"
      >
        {!programsOnly && <RightDisclosureSummary py={0} fontWeight="600">{t("clientView.assignedPrograms", "Programmes assignés")} ({programmes.length})</RightDisclosureSummary>}
        <Flex justify="space-between" align={{ base: "stretch", md: "center" }} mt={programsOnly ? 0 : 4} mb={4} direction={{ base: "column", md: "row" }} gap={2}>
          {programsOnly && <Text as="h2" fontWeight="600" fontSize={{ base: "xl", md: "md" }}>{t("clientView.assignedPrograms", "Programmes assignés")} ({programmes.length})</Text>}
          <HStack spacing={2} wrap="wrap" w={{ base: "full", md: "auto" }} ms="auto">
            <Button size="sm" variant="outline" borderRadius="full" flex={{ base: 1, md: "initial" }} onClick={assignProg.onOpen}>
              {t("clientView.assignProgram", "Assigner un programme")}
            </Button>
            <Button size="sm" variant="outline" borderRadius="full" flex={{ base: 1, md: "initial" }} onClick={() => navigate("/programmes")}>
              {t("clientView.viewAll", "Voir tous")}
            </Button>
          </HStack>
        </Flex>

        {/* Desktop */}
        <Box
          display={{ base: "none", xl: "block" }}
          overflowX="auto"
          overflowY={sortedProgrammes.length > ASSIGNED_PROGRAMS_VISIBLE_COUNT ? "auto" : "visible"}
          maxH={sortedProgrammes.length > ASSIGNED_PROGRAMS_VISIBLE_COUNT ? "450px" : "none"}
          w="100%"
          sx={{
            scrollbarWidth: "thin",
            "&::-webkit-scrollbar": { width: "7px", height: "7px" },
            "&::-webkit-scrollbar-thumb": { bg: panelBorder, borderRadius: "full" },
          }}
        >
          <Table variant="simple" size="md" w="100%" sx={{ "th": { whiteSpace: "normal" }, "td": { verticalAlign: "top" } }}>
            <Thead bg={tableHeaderBg} position="sticky" top={0} zIndex={2} sx={{ "& th": { bg: tableHeaderBg } }}>
              <Tr>
                <Th>{t("dashboard.col_name", "Nom")}</Th>
                <Th>{t("clientView.lastActivity", "Dernière activité")}</Th>
                <Th>{t("clientView.sessionsDonePlanned", "Sessions (faites/prévues)")}</Th>
                <Th>{t("clientView.lastShort", "Dern. séance")}</Th>
                <Th>{t("dashboard.col_action", "Action")}</Th>
              </Tr>
            </Thead>
            <Tbody>
              {sortedProgrammes.map((p) => {
                const totalPrevues = getProgramPlannedSessionTotal(p);
                const nbSessEff = getCompletedSessionsForProgramme(p);

                const lastSessObj = getLastSessionPlayedInfo(p, t);

                const lastActivityDate = getProgrammeLastActivityDate(p);
                const assignedDate = pickAssignedDate(p);
                const weekProgressLabel = formatProgramWeekProgress(p, t, { includeInitialWeek: true });

                const noteTooltip = (() => {
                  if (!p.__lastRating) return null;
                  const idx = Number.isInteger(p.__lastRatingSessionIndex)
                    ? p.__lastRatingSessionIndex + 1
                    : null;
                  const d =
                    p.__lastRatingDate instanceof Date
                      ? p.__lastRatingDate.toLocaleDateString()
                      : null;

                  if (idx && d) return `Dernière note — Séance ${idx} (${d})`;
                  if (idx) return `Dernière note — Séance ${idx}`;
                  if (d) return `Dernière note (${d})`;
                  return "Dernière note";
                })();

                return (
                  <Tr key={p.id} _hover={{ bg: subtlePanelBg }}>
                    <Td minW="180px">
                      <VStack align="start" spacing={1}>
                        <Text fontWeight="semibold" overflowWrap="anywhere">{p.nomProgramme || p.name || p.id}</Text>
                        <StarsPreview value={p.__lastRating} tooltip={noteTooltip} />
                      </VStack>
                    </Td>

                    <Td>
                      <VStack align="start" spacing={0}>
                        <Text>{lastActivityDate ? lastActivityDate.toLocaleDateString() : "—"}</Text>
                        <Text fontSize="xs" color={muted}>
                          {assignedDate ? `Assigné/créé : ${assignedDate.toLocaleDateString()}` : "—"}
                        </Text>
                        {weekProgressLabel ? (
                          <Badge mt={1} variant="subtle" colorScheme="purple" borderRadius="full">
                            {weekProgressLabel}
                          </Badge>
                        ) : null}
                      </VStack>
                    </Td>

                    <Td>
                      {nbSessEff}/{totalPrevues}
                    </Td>

                    <Td>
                      <VStack align="start" spacing={0}>
                        <Text>{lastSessObj ? lastSessObj.date.toLocaleDateString() : "—"}</Text>
                        {lastSessObj?.name && (
                          <Text fontSize="xs" color={muted} overflowWrap="anywhere" title={lastSessObj.name}>
                            {lastSessObj.name}
                          </Text>
                        )}
                      </VStack>
                    </Td>

                    <Td>
                      <HStack spacing={2} flexWrap="nowrap" w="max-content" sx={{ "& > button": { flexShrink: 0, whiteSpace: "nowrap", minH: "44px" } }}>
                        <Button
                          size="sm"
                          leftIcon={<FiEye />}
                          variant="outline"
                          onPointerEnter={() => warmProgramRoute(clientId, p.id)}
                          onFocus={() => warmProgramRoute(clientId, p.id)}
                          onClick={() => navigate(`/clients/${clientId}/programmes/${p.id}`, {
                            state: { prefetchedProgram: p, prefetchedClient: client },
                          })}
                        >
                          {t("common.view", "Voir")}
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<FiCopy />}
                          isLoading={duplicatingId === p.id}
                          onClick={() => duplicateProgramme(p.id)}
                        >
                          {t("common.duplicate", "Dupliquer")}
                        </Button>

                        <Button
                          size="sm"
                          colorScheme="red"
                          variant="outline"
                          leftIcon={<FiXCircle />}
                          onClick={() => {
                            setToRemove(p.id);
                            confirmDesassign.onOpen();
                          }}
                        >
                          {t("clientView.unassign", "Désassigner")}
                        </Button>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}

              {sortedProgrammes.length === 0 && (
                <Tr>
                  <Td colSpan={5} textAlign="center">
                    {t("programs.empty", "Aucun programme")}
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </Box>

        {/* Mobile cartes */}
        <Box
          display={{ base: "block", xl: "none" }}
          overflowY={sortedProgrammes.length > ASSIGNED_PROGRAMS_VISIBLE_COUNT ? "auto" : "visible"}
          maxH={sortedProgrammes.length > ASSIGNED_PROGRAMS_VISIBLE_COUNT ? "1260px" : "none"}
          pr={sortedProgrammes.length > ASSIGNED_PROGRAMS_VISIBLE_COUNT ? 1 : 0}
          sx={{
            scrollbarWidth: "thin",
            "&::-webkit-scrollbar": { width: "5px" },
            "&::-webkit-scrollbar-thumb": { bg: panelBorder, borderRadius: "full" },
          }}
        >
          <VStack spacing={3} align="stretch">
            {sortedProgrammes.map((p) => {
              const totalPrevues = getProgramPlannedSessionTotal(p);
              const nbSessEff = getCompletedSessionsForProgramme(p);
              const percent =
                totalPrevues > 0 ? Math.min(100, Math.round((nbSessEff / totalPrevues) * 100)) : 0;

              const lastActivityDate = getProgrammeLastActivityDate(p);
              const lastSessObj = getLastSessionPlayedInfo(p, t);
              const weekProgressLabel = formatProgramWeekProgress(p, t, { includeInitialWeek: true });

              const noteTooltip = (() => {
                if (!p.__lastRating) return null;
                const idx = Number.isInteger(p.__lastRatingSessionIndex)
                  ? p.__lastRatingSessionIndex + 1
                  : null;
                const d =
                  p.__lastRatingDate instanceof Date
                    ? p.__lastRatingDate.toLocaleDateString()
                    : null;

                if (idx && d) return `Dernière note — Séance ${idx} (${d})`;
                if (idx) return `Dernière note — Séance ${idx}`;
                if (d) return `Dernière note (${d})`;
                return "Dernière note";
              })();

              return (
                <Box
                  key={p.id}
                  bg={subtlePanelBg}
                  border="1px solid"
                  borderColor={panelBorder}
                  borderRadius="22px"
                  p={4}
                  boxShadow={shadow}
                >
                  <VStack align="start" spacing={1}>
                    <Text fontWeight="600" fontSize="lg" lineHeight="1.2">
                      {p.nomProgramme || p.name || p.id}
                    </Text>
                    <StarsPreview value={p.__lastRating} tooltip={noteTooltip} />
                  </VStack>

                  <SimpleGrid columns={2} spacing={2} mt={3}>
                    <Box bg={panelBg} border="1px solid" borderColor={panelBorder} borderRadius="16px" p={2.5}>
                      <Text fontSize="10px" color={muted} fontWeight="600" textTransform="uppercase" overflowWrap="anywhere">
                        {t("dashboard.week", "Semaine")}
                      </Text>
                      <Text mt={1} fontSize="sm" fontWeight="600" overflowWrap="anywhere">
                        {weekProgressLabel || "—"}
                      </Text>
                    </Box>
                    <Box bg={panelBg} border="1px solid" borderColor={panelBorder} borderRadius="16px" p={2.5}>
                      <Text fontSize="10px" color={muted} fontWeight="600" textTransform="uppercase" overflowWrap="anywhere">
                        {t("dashboard.sessions", "Séances")}
                      </Text>
                      <Text mt={1} fontSize="sm" fontWeight="600" overflowWrap="anywhere">
                        {nbSessEff}/{totalPrevues}
                      </Text>
                    </Box>
                    <Box bg={panelBg} border="1px solid" borderColor={panelBorder} borderRadius="16px" p={2.5}>
                      <Text fontSize="10px" color={muted} fontWeight="600" textTransform="uppercase" overflowWrap="anywhere">
                        {t("clientView.lastActivity", "Dernière activité")}
                      </Text>
                      <Text mt={1} fontSize="sm" fontWeight="600" overflowWrap="anywhere">
                        {lastActivityDate ? lastActivityDate.toLocaleDateString() : "—"}
                      </Text>
                    </Box>
                    <Box bg={panelBg} border="1px solid" borderColor={panelBorder} borderRadius="16px" p={2.5}>
                      <Text fontSize="10px" color={muted} fontWeight="600" textTransform="uppercase" overflowWrap="anywhere">
                        {t("clientView.lastPlayedSession", "Dernière séance jouée")}
                      </Text>
                      <Text mt={1} fontSize="sm" fontWeight="600" overflowWrap="anywhere">
                        {lastSessObj?.name || "—"}
                      </Text>
                      {lastSessObj?.date ? (
                        <Text mt={1} fontSize="xs" color={muted} overflowWrap="anywhere">
                          {lastSessObj.date.toLocaleDateString()}
                        </Text>
                      ) : null}
                    </Box>
                  </SimpleGrid>

                  <HStack justify="space-between" mt={3} mb={1}>
                    <Text fontSize="sm" color={muted}>
                      {t("clientView.globalProgress", "Progression globale")}
                    </Text>
                    <Text fontSize="sm" fontWeight="semibold">
                      {percent}%
                    </Text>
                  </HStack>
                  <Progress value={percent} size="sm" borderRadius="full" />

                  <SimpleGrid columns={2} spacing={2} mt={4}>
                    <Button
                      size="sm"
                      variant="outline"
                      borderRadius="full"
                      leftIcon={<FiEye />}
                      onPointerEnter={() => warmProgramRoute(clientId, p.id)}
                      onFocus={() => warmProgramRoute(clientId, p.id)}
                      onClick={() => navigate(`/clients/${clientId}/programmes/${p.id}`, {
                        state: { prefetchedProgram: p, prefetchedClient: client },
                      })}
                    >
                      {t("common.view", "Voir")}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      borderRadius="full"
                      leftIcon={<FiCopy />}
                      isLoading={duplicatingId === p.id}
                      onClick={() => duplicateProgramme(p.id)}
                    >
                      {t("common.duplicate", "Dupliquer")}
                    </Button>

                    <Button
                      size="sm"
                      colorScheme="red"
                      variant="outline"
                      borderRadius="full"
                      leftIcon={<FiXCircle />}
                      gridColumn="1 / -1"
                      onClick={() => {
                        setToRemove(p.id);
                        confirmDesassign.onOpen();
                      }}
                    >
                      {t("clientView.unassign", "Désassigner")}
                    </Button>
                  </SimpleGrid>
                </Box>
              );
            })}
          </VStack>
        </Box>
      </Box>

      {/* Comparateur */}
      {!(isAdmin || hasCoachAccess) && sortedProgrammes.length > 0 && (
        <>
          <Box
            display={{ base: "none", md: "block" }}
            bg={panelBg}
            border="1px solid"
            borderColor={panelBorder}
            p={{ base: 4, md: 6 }}
            borderRadius="22px"
            boxShadow={shadow}
            mb={6}
            overflowX="auto"
          >
            <Text fontWeight="600" mb={3}>
              {t("clientView.compareSession", "Comparer des séances")}
            </Text>
            {secondaryContentReady && programmeDetailsReady && (
              <SafeBoundary>
                <Suspense fallback={<Spinner size="sm" />}>
                  <SessionComparator
                    key={comparatorKey}
                    clientId={clientId}
                    programmes={sortedProgrammes}
                  />
                </Suspense>
              </SafeBoundary>
            )}
          </Box>

          <Box display={{ base: "block", md: "none" }} mb={6}>
            <Button w="full" {...theme.primaryButtonProps} onClick={compareModal.onOpen}>
              {t("clientView.compareSession", "Comparer des séances")}
            </Button>
            <Modal
              isOpen={compareModal.isOpen}
              onClose={compareModal.onClose}
              isCentered size="6xl"
              scrollBehavior="inside"
            >
              <ModalOverlay />
              <ModalContent sx={{ "& .chakra-button": { minH: "44px", h: "auto", whiteSpace: "normal", py: 2 }, "& .chakra-select": { minH: "44px" } }} bg={pageBg} maxW={{ base: "calc(100% - 32px)", md: "95vw" }} maxH={{ base: "82dvh", md: "90vh" }} borderRadius="24px">
                <ModalHeader>{t("clientView.compareSession", "Comparer des séances")}</ModalHeader>
                <ModalCloseButton />
                <ModalBody overflowY="auto" px={{ base: 3, md: 6 }}>
                  <Box bg={panelBg} border="1px solid" borderColor={panelBorder} p={4} borderRadius="22px" boxShadow={shadow} overflowX="auto">
                    <SafeBoundary>
                      <Suspense fallback={<Spinner size="sm" />}>
                        <SessionComparator
                          key={comparatorKey}
                          clientId={clientId}
                          programmes={sortedProgrammes}
                        />
                      </Suspense>
                    </SafeBoundary>
                  </Box>
                </ModalBody>
                <ModalFooter flexWrap="wrap" gap={3}>
                  <Button variant="outline" onClick={compareModal.onClose}>{t("common.close", "Fermer")}</Button>
                </ModalFooter>
              </ModalContent>
            </Modal>
          </Box>
        </>
      )}

      {canManageNutrition && (
        <Box as={isNutritionOnlyClient ? 'section' : 'details'} bg={panelBg} border="1px solid" borderColor={panelBorder} mb={6} p={{ base: 4, md: 6 }} borderRadius="22px" boxShadow={shadow}>
          <Box as={isNutritionOnlyClient ? 'h2' : RightDisclosureSummary} py={0} fontWeight="600" mb={3}>
            {t("nutrition.title", "Nutrition")}
          </Box>
          <SafeBoundary
            fallback={
              <Box p={4} border="1px solid" borderColor="red.200" borderRadius="md">
                <Text fontWeight="600" color="red.500">{t("auto.ClientView.une_erreur_empeche_l_affichage_de_la_section_nutri", "Une erreur empêche l’affichage de la section Nutrition.")}</Text>
                <Text fontSize="sm" mt={1}>{t("auto.ClientView.la_page_reste_utilisable", "(La page reste utilisable.)")}</Text>
              </Box>
            }
          >
            <Suspense fallback={<Spinner size="sm" />}>
              <ClientNutritionSection
                onAssessmentCount={setNutritionSummary}
                clientId={clientId}
                client={client}
                prefetchedAssessments={location.state?.prefetchedNutritionAssessments}
                requiresNutritionAccess
              />
            </Suspense>
          </SafeBoundary>
        </Box>
      )}

      {/* Mesures + graphes */}
      <Box as="details" bg={panelBg} border="1px solid" borderColor={panelBorder} mb={6} p={4} borderRadius="22px" boxShadow={shadow}>
        <RightDisclosureSummary fontWeight="600" mb={3}>{t("stats.bodyComp", "Composition corporelle")}</RightDisclosureSummary>
        <Flex
          justify="space-between"
          align={{ base: "stretch", md: "center" }}
          direction={{ base: "column", md: "row" }}
          gap={3}
          mb={4}
        >

          <Wrap spacing="10px" justify={{ base: "flex-start", md: "flex-end" }}>
            <WrapItem>
              <HStack>
                <Text fontSize="sm" color={muted}>
                  {t("stats.fields.height", "Taille").replace(/\s*\(.*?\)/, "")}
                </Text>
                <Select
                  size="sm"
                  value={heightUnit}
                  onChange={(e) => onChangeHeightUnit(e.target.value)}
                  w="90px"
                >
                  <option value="cm">{t("units.cm", "cm")}</option>
                  <option value="ftin">{t("units.ftin", "ft/in")}</option>
                </Select>
              </HStack>
            </WrapItem>

            <WrapItem>
              <HStack>
                <Text fontSize="sm" color={muted}>
                  {t("stats.fields.weight", "Poids").replace(/\s*\(.*?\)/, "")}
                </Text>
                <Select
                  size="sm"
                  value={weightUnit}
                  onChange={(e) => onChangeWeightUnit(e.target.value)}
                  w="90px"
                >
                  <option value="kg">{t("units.kg", "kg")}</option>
                  <option value="lbs">{t("units.lbs", "lbs")}</option>
                </Select>
              </HStack>
            </WrapItem>

            <WrapItem display={{ base: "none", md: "inline-flex" }}>
              <Button size="sm" {...theme.primaryButtonProps} onClick={openNewMeasure}>
                {t("stats.addMeasure", "Ajouter mesure")}
              </Button>
            </WrapItem>
          </Wrap>
        </Flex>

        <Box display={{ base: "block", md: "none" }} mb={3}>
          <Button w="full" size="md" {...theme.primaryButtonProps} onClick={openNewMeasure}>
            {t("stats.addMeasure", "Ajouter mesure")}
          </Button>
        </Box>

        {secondaryContentReady && (
          <Suspense fallback={null}>
            <ClientMeasurementCharts
              key={clientId}
              measures={measures}
              profile={client}
              fallbackReadings={scopedNutritionBodyReadings(nutritionSummary, clientId, user?.uid, canManageNutrition)}
              heightUnit={heightUnit}
              weightUnit={weightUnit}
              subtlePanelBg={subtlePanelBg}
              panelBorder={panelBorder}
              shadow={shadow}
              lineStroke={lineStroke}
            />
          </Suspense>
        )}
      </Box>

      {/* Modal désassign */}
      <Modal isOpen={confirmDesassign.isOpen} onClose={() => { if (!isUnassigning) confirmDesassign.onClose(); }} closeOnEsc={!isUnassigning} closeOnOverlayClick={!isUnassigning} isCentered>
        <ModalOverlay />
        <ModalContent sx={{ "& .chakra-button": { minH: "44px", h: "auto", whiteSpace: "normal", py: 2 } }}>
          <ModalHeader>{t("clientView.unassignConfirmTitle", "Retirer le programme ?")}</ModalHeader>
          <ModalCloseButton isDisabled={isUnassigning} />
          <ModalBody>
            {t("clientView.unassignConfirmBody", "Cette action est irréversible.")}
          </ModalBody>
          <ModalFooter flexWrap="wrap" gap={3}>
            <Button variant="outline" isDisabled={isUnassigning} onClick={confirmDesassign.onClose}>
              {t("common.cancel", "Annuler")}
            </Button>
            <Button colorScheme="red" ml={3} onClick={handleConfirm} isLoading={isUnassigning}>
              {t("clientView.unassign", "Désassigner")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Modal assign */}
      <Modal isOpen={assignProg.isOpen} onClose={() => { if (!assigning) assignProg.onClose(); }} closeOnEsc={!assigning} closeOnOverlayClick={!assigning} isCentered>
        <ModalOverlay />
        <ModalContent sx={{ "& .chakra-button": { minH: "44px", h: "auto", whiteSpace: "normal", py: 2 }, "& .chakra-select": { minH: "44px" } }} maxW="xl" mx={3} borderRadius="22px">
          <ModalHeader>{t("clientView.assignProgram", "Assigner un programme")}</ModalHeader>
          <ModalCloseButton isDisabled={assigning} />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <FormControl>
                <FormLabel>{t("clientView.programTemplate", "Programme")}</FormLabel>
                {loadingBaseProgrammes ? (
                  <HStack>
                    <Spinner size="sm" />
                    <Text fontSize="sm" color={muted}>
                      {t("common.loading", "Chargement...")}
                    </Text>
                  </HStack>
                ) : (
                  <Select
                    value={assignForm.baseProgrammeId}
                    onChange={(e) =>
                      setAssignForm((prev) => ({
                        ...prev,
                        baseProgrammeId: e.target.value,
                      }))
                    }
                    placeholder={t("clientView.selectProgram", "Sélectionner un programme")}
                  >
                    {baseProgrammes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.__label || p.nomProgramme || p.name || p.id}
                      </option>
                    ))}
                  </Select>
                )}
              </FormControl>

              <FormControl>
                <FormLabel>{t("clientView.programNameOptional", "Nom (optionnel)")}</FormLabel>
                <Input
                  value={assignForm.customName}
                  onChange={(e) =>
                    setAssignForm((prev) => ({
                      ...prev,
                      customName: e.target.value,
                    }))
                  }
                  placeholder={t(
                    "clientView.programNamePlaceholder",
                    "Laisser vide pour le nom par défaut"
                  )}
                />
              </FormControl>

              <AssignmentPlacement client={client} value={assignmentPlacement} onChange={setAssignmentPlacement} disabled={assigning || !programmeDetailsReady} />
              <Text fontSize="sm" color={muted}>
                {t(
                  "clientView.assignInfo",
                  "Le programme sera ajouté au client et disponible immédiatement."
                )}
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter justifyContent="space-between" gap={3} flexWrap="wrap">
            <Button variant="outline" isDisabled={assigning} onClick={assignProg.onClose}>
              {t("common.cancel", "Annuler")}
            </Button>
            <Button
              {...theme.primaryButtonProps}
              onClick={handleAssignProgramme}
              isLoading={assigning}
              isDisabled={loadingBaseProgrammes || (assignmentPlacement !== 'separate' && !programmeDetailsReady)}
            >
              {t("clientView.assign", "Assigner")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Modal nouvelle mesure */}
      <Modal isOpen={addMeas.isOpen} onClose={savingMeasure ? () => {} : addMeas.onClose} isCentered scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent sx={{ "& .chakra-button": { minH: "44px", h: "auto", whiteSpace: "normal", py: 2 }, "& .chakra-select": { minH: "44px" } }} maxW="xl" mx={3} maxH="90dvh" borderRadius="22px">
          <ModalHeader>{t("stats.modal.title", "Nouvelle mesure")}</ModalHeader>
          <ModalCloseButton />
          <ModalBody overflowY="auto">
            <VStack spacing={4} w="100%">
              <FormControl>
                <FormLabel>{t("stats.fields.date", "Date")}</FormLabel>
                <Input
                  type="date"
                  value={newMeas.date}
                  onChange={(e) => setNewMeas((p) => ({ ...p, date: e.target.value }))}
                />
              </FormControl>

              <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap={4} w="100%">
                <FormControl>
                  <HStack justify="space-between">
                    <FormLabel mb={0}>{heightLabel}</FormLabel>
                    <Select
                      size="sm"
                      w="100px"
                      value={heightUnit}
                      onChange={(e) => onChangeHeightUnit(e.target.value)}
                    >
                      <option value="cm">{t("units.cm", "cm")}</option>
                      <option value="ftin">{t("units.ftin", "ft/in")}</option>
                    </Select>
                  </HStack>

                  {heightUnit === "cm" ? (
                    <Input
                      type="number"
                      value={newMeas.taille ?? ""}
                      onChange={(e) => setNewMeas((p) => ({ ...p, taille: e.target.value }))}
                      placeholder="170"
                    />
                  ) : (
                    <HStack>
                      {(() => {
                        const { ft, inch } = cmToFtIn(newMeas.taille);
                        return (
                          <>
                            <Input
                              type="number"
                              placeholder={t("auto.ClientView.ft", "ft")}
                              value={ft === "" ? "" : ft}
                              onChange={(e) =>
                                setNewMeas((p) => ({
                                  ...p,
                                  taille: ftInToCm(e.target.value, inch),
                                }))
                              }
                            />
                            <Input
                              type="number"
                              placeholder={t("auto.ClientView.in", "in")}
                              value={inch === "" ? "" : inch}
                              onChange={(e) =>
                                setNewMeas((p) => ({
                                  ...p,
                                  taille: ftInToCm(ft, e.target.value),
                                }))
                              }
                            />
                          </>
                        );
                      })()}
                    </HStack>
                  )}
                </FormControl>

                <FormControl>
                  <HStack justify="space-between">
                    <FormLabel mb={0}>{weightLabel}</FormLabel>
                    <Select
                      size="sm"
                      w="100px"
                      value={weightUnit}
                      onChange={(e) => onChangeWeightUnit(e.target.value)}
                    >
                      <option value="kg">{t("units.kg", "kg")}</option>
                      <option value="lbs">{t("units.lbs", "lbs")}</option>
                    </Select>
                  </HStack>

                  {weightUnit === "kg" ? (
                    <Input
                      type="number"
                      value={newMeas.poids ?? ""}
                      onChange={(e) => setNewMeas((p) => ({ ...p, poids: e.target.value }))}
                      placeholder="70"
                    />
                  ) : (
                    <Input
                      type="number"
                      placeholder="154"
                      value={newMeas.poids === "" ? "" : kgToLbs(newMeas.poids)}
                      onChange={(e) =>
                        setNewMeas((p) => ({ ...p, poids: lbsToKg(e.target.value) }))
                      }
                    />
                  )}
                </FormControl>

                <FormControl>
                  <FormLabel>{t("stats.fields.bmi", "IMC")}</FormLabel>
                  <Input
                    type="number"
                    value={entryBmi ?? ""}
                    isReadOnly
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>{t("stats.fields.ffmi")}</FormLabel>
                  <Input aria-label={t("stats.fields.ffmi")} value={calculateEntryFfmi(newMeas.taille, newMeas.poids, newMeas.fatMass) ?? ""} placeholder="—" isReadOnly />
                </FormControl>

                <FormControl>
                  <FormLabel>{t("stats.fields.fat", "Masse grasse (%)")}</FormLabel>
                  <Input
                    type="number"
                    value={newMeas.fatMass ?? ""}
                    onChange={(e) => setNewMeas((p) => ({ ...p, fatMass: e.target.value }))}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>{`${t("stats.fields.muscle", "Masse musculaire").replace(/\s*\(.*?\)/, "")} (${weightUnit})`}</FormLabel>
                  <Input
                    type="number"
                    value={
                      weightUnit === "kg"
                        ? newMeas.muscleMass ?? ""
                        : newMeas.muscleMass === ""
                        ? ""
                        : kgToLbs(newMeas.muscleMass)
                    }
                    onChange={(e) =>
                      setNewMeas((p) => ({
                        ...p,
                        muscleMass:
                          weightUnit === "kg" ? e.target.value : lbsToKg(e.target.value),
                      }))
                    }
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>{t("stats.fields.water", "Eau (%)")}</FormLabel>
                  <Input
                    type="number"
                    value={newMeas.waterMass ?? ""}
                    onChange={(e) => setNewMeas((p) => ({ ...p, waterMass: e.target.value }))}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>{`${t("stats.fields.bone", "Masse osseuse").replace(/\s*\(.*?\)/, "")} (${weightUnit})`}</FormLabel>
                  <Input
                    type="number"
                    value={
                      weightUnit === "kg"
                        ? newMeas.boneMass ?? ""
                        : newMeas.boneMass === ""
                        ? ""
                        : kgToLbs(newMeas.boneMass)
                    }
                    onChange={(e) =>
                      setNewMeas((p) => ({
                        ...p,
                        boneMass: weightUnit === "kg" ? e.target.value : lbsToKg(e.target.value),
                      }))
                    }
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>{t("stats.fields.metabolicAge", "Âge métabolique")}</FormLabel>
                  <Input
                    type="number"
                    value={newMeas.metabolicAge ?? ""}
                    onChange={(e) => setNewMeas((p) => ({ ...p, metabolicAge: e.target.value }))}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>{t("stats.fields.visceralFat", "Graisse viscérale (score)")}</FormLabel>
                  <Input
                    type="number"
                    value={newMeas.visceralFatScore ?? ""}
                    onChange={(e) =>
                      setNewMeas((p) => ({ ...p, visceralFatScore: e.target.value }))
                    }
                    placeholder="1..20+"
                  />
                </FormControl>
              </Grid>
            </VStack>
          </ModalBody>
          <ModalFooter justifyContent="space-between" flexWrap="wrap" gap={3}>
            <Button variant="outline" borderRadius="full" isDisabled={savingMeasure} onClick={addMeas.onClose}>
              {t("common.cancel", "Annuler")}
            </Button>
            <Button {...theme.primaryButtonProps} borderRadius="full" isLoading={savingMeasure} isDisabled={!newMeas.date} onClick={handleAdd}>
              {t("stats.addMeasure", "Ajouter mesure")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Modal edit client */}
      <Modal isOpen={editClient.isOpen} onClose={() => { if (!isSavingClient) editClient.onClose(); }} closeOnEsc={!isSavingClient} closeOnOverlayClick={!isSavingClient} isCentered>
        <ModalOverlay />
        <ModalContent sx={{ "& .chakra-button": { minH: "44px", h: "auto", whiteSpace: "normal", py: 2 }, "& .chakra-select": { minH: "44px" } }} maxW="3xl" mx={3} borderRadius="22px">
          <ModalHeader>{t("clientView.editClient", "Modifier client")}</ModalHeader>
          <ModalCloseButton isDisabled={isSavingClient} />
          <ModalBody>
            <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap={4}>
              <FormControl>
                <FormLabel>{t("profile.labels.firstName", "Prénom")}</FormLabel>
                <Input
                  isDisabled={isSavingClient}
                  value={editData.prenom ?? editSnapshot.prenom ?? editSnapshot.firstName ?? ""}
                  onChange={(e) => setEditData((p) => ({ ...p, prenom: e.target.value }))}
                />
              </FormControl>

              <FormControl>
                <FormLabel>{t("profile.labels.lastName", "Nom")}</FormLabel>
                <Input
                  isDisabled={isSavingClient}
                  value={editData.nom ?? editSnapshot.nom ?? editSnapshot.lastName ?? ""}
                  onChange={(e) => setEditData((p) => ({ ...p, nom: e.target.value }))}
                />
              </FormControl>

              <FormControl>
                <FormLabel>{t("profile.labels.email", "Email")}</FormLabel>
                <Input
                  isDisabled={isSavingClient}
                  type="email"
                  value={editData.email ?? editSnapshot.email ?? ""}
                  onChange={(e) => setEditData((p) => ({ ...p, email: e.target.value }))}
                />
              {emailRecovery && <Text role="status" fontSize="sm">{sharedClientMessage(i18n.language, "pendingEmail")}</Text>}
              </FormControl>

              <FormControl>
                <FormLabel>{t("clientCreation.birthDate", "Date de naissance")}</FormLabel>
                <Input
                  isDisabled={isSavingClient}
                  type="date"
                  value={editData.dateNaissance ?? profileDateInput(editProfile.birthDate)}
                  onChange={(e) =>
                    setEditData((p) => ({ ...p, dateNaissance: e.target.value }))
                  }
                />
              </FormControl>

              <FormControl>
                <FormLabel>{t("profile.labels.phone", "Téléphone")}</FormLabel>
                <Input
                  isDisabled={isSavingClient}
                  value={editData.telephone ?? editSnapshot.telephone ?? ""}
                  onChange={(e) => setEditData((p) => ({ ...p, telephone: e.target.value }))}
                />
              </FormControl>

              <FormControl>
                <FormLabel>{t("clientCreation.level", "Niveau")}</FormLabel>
                <Select
                  isDisabled={isSavingClient}
                  value={editData.niveauSportif ?? profileText(editProfile.level)}
                  onChange={(e) =>
                    setEditData((p) => ({ ...p, niveauSportif: e.target.value }))
                  }
                >
                  {!levelOptions.some(o => o.value === (editData.niveauSportif ?? profileText(editProfile.level))) && <option value={editData.niveauSportif ?? profileText(editProfile.level)}>{(editData.niveauSportif ?? profileText(editProfile.level)) || "—"}</option>}
                  {levelOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>{t("clientCreation.gender", "Sexe")}</FormLabel>
                <Select
                  isDisabled={isSavingClient}
                  value={editData.sexe ?? editSnapshot.gender ?? editSnapshot.sexe ?? ""}
                  onChange={(e) => setEditData((p) => ({ ...p, sexe: e.target.value }))}
                >
                  <option value="">{t("clientCreation.gender", "Sexe")}</option>
                  <option value="Homme">{t("clientCreation.genderMale", "Homme")}</option>
                  <option value="Femme">{t("clientCreation.genderFemale", "Femme")}</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>{t("autoQ.goal", "Objectif")}</FormLabel>
                <Select
                  isDisabled={isSavingClient}
                  value={editData.objectifs ?? profileText(editProfile.goal)}
                  onChange={(e) => setEditData((p) => ({ ...p, objectifs: e.target.value }))}
                >
                  {!objectiveOptions.some(o => o.value === (editData.objectifs ?? profileText(editProfile.goal))) && <option value={editData.objectifs ?? profileText(editProfile.goal)}>{(editData.objectifs ?? profileText(editProfile.goal)) || "—"}</option>}
                  {objectiveOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>{t("clientCreation.language", "Langue")}</FormLabel>
                <Select
                  isDisabled={isSavingClient}
                  value={editData.langue ?? editProfile.language}
                  onChange={(e) => setEditData((p) => ({ ...p, langue: e.target.value }))}
                >
                  {!languageOptions.some(o => profileLanguage(o.value) === (editData.langue ?? editProfile.language)) && <option value={editData.langue ?? editProfile.language}>{editData.langue ?? editProfile.language}</option>}
                  {languageOptions.map((o) => (
                    <option key={o.value} value={profileLanguage(o.value)}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl gridColumn={{ base: "auto", sm: "1 / -1" }}>
                <FormLabel>{t("clientView.internalNotes.title")}</FormLabel>
                <Input
                  as="textarea"
                  rows={4}
                  value={editData.internalNote ?? internalNote.text}
                  maxLength={8000}
                  isDisabled={isSavingClient || internalNote.loading || internalNote.error}
                  onChange={(e) => setEditData((p) => ({ ...p, internalNote: e.target.value }))}
                />
                <Text fontSize="sm" mt={2}>{t(internalNote.error ? "clientView.internalNotes.loadError" : "clientView.internalNotes.privacy")}</Text>
              </FormControl>

              <Divider gridColumn={{ base: "auto", sm: "1 / -1" }} />

              <FormControl>
                <HStack justify="space-between">
                  <FormLabel mb={0}>{heightLabel}</FormLabel>
                  <Select
                  isDisabled={isSavingClient}
                    size="sm"
                    w="100px"
                    value={heightUnit}
                    onChange={(e) => onChangeHeightUnit(e.target.value)}
                  >
                    <option value="cm">{t("units.cm", "cm")}</option>
                    <option value="ftin">{t("units.ftin", "ft/in")}</option>
                  </Select>
                </HStack>

                {heightUnit === "cm" ? (
                  <Input
                  isDisabled={isSavingClient}
                    type="number"
                    value={editData.taille ?? editProfile.heightCm ?? ""}
                    onChange={(e) => setEditData((p) => ({ ...p, taille: e.target.value }))}
                  />
                ) : (
                  <HStack>
                    {(() => {
                      const baseCm = editData.taille ?? editProfile.heightCm ?? "";
                      const { ft, inch } = cmToFtIn(baseCm);
                      return (
                        <>
                          <Input
                  isDisabled={isSavingClient}
                            type="number"
                            placeholder={t("auto.ClientView.ft", "ft")}
                            value={ft === "" ? "" : ft}
                            onChange={(e) =>
                              setEditData((p) => ({
                                ...p,
                                taille: ftInToCm(e.target.value, inch),
                              }))
                            }
                          />
                          <Input
                  isDisabled={isSavingClient}
                            type="number"
                            placeholder={t("auto.ClientView.in", "in")}
                            value={inch === "" ? "" : inch}
                            onChange={(e) =>
                              setEditData((p) => ({
                                ...p,
                                taille: ftInToCm(ft, e.target.value),
                              }))
                            }
                          />
                        </>
                      );
                    })()}
                  </HStack>
                )}
              </FormControl>

              <FormControl>
                <HStack justify="space-between">
                  <FormLabel mb={0}>{weightLabel}</FormLabel>
                  <Select
                  isDisabled={isSavingClient}
                    size="sm"
                    w="100px"
                    value={weightUnit}
                    onChange={(e) => onChangeWeightUnit(e.target.value)}
                  >
                    <option value="kg">{t("units.kg", "kg")}</option>
                    <option value="lbs">{t("units.lbs", "lbs")}</option>
                  </Select>
                </HStack>

                {weightUnit === "kg" ? (
                  <Input
                  isDisabled={isSavingClient}
                    type="number"
                    value={editData.poids ?? editProfile.weightKg ?? ""}
                    onChange={(e) => setEditData((p) => ({ ...p, poids: e.target.value }))}
                  />
                ) : (
                  <Input
                  isDisabled={isSavingClient}
                    type="number"
                    value={
                      (editData.poids ?? editProfile.weightKg ?? "") === ""
                        ? ""
                        : kgToLbs(editData.poids ?? editProfile.weightKg)
                    }
                    onChange={(e) =>
                      setEditData((p) => ({ ...p, poids: lbsToKg(e.target.value) }))
                    }
                  />
                )}
              </FormControl>
            </Grid>
          </ModalBody>
          <ModalFooter justifyContent="space-between" flexWrap="wrap" gap={3}>
            <Button
              variant="outline"
              onClick={() => handleEdit({ forceEmail: true })}
              isDisabled={isSavingClient || !normalizeEmail(editData.email ?? editSnapshot.email)}
              isLoading={isSavingClient}
            >
              {t("clientsList.edit.resendAccessEmail", "Renvoyer l’e-mail d’accès")}
            </Button>
            <HStack flexWrap="wrap" spacing={3}>
              <Button variant="outline" onClick={editClient.onClose} isDisabled={isSavingClient}>
                {t("common.cancel", "Annuler")}
              </Button>
              <Button {...theme.primaryButtonProps} onClick={() => handleEdit()} isLoading={isSavingClient}>
                {t("profile.actions.save", "Enregistrer mes infos")}
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
      </Box>
    </Box>
  );
}


const ClubAdministrationView = lazy(() => import('./dashboard/ClubClientAdministration'));
const identityUrl = path => path;

// The club owner enters through administration; coaches keep their usual client view.
export default function ClientView() {
  const { user } = useAuth();
  const { clientId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useAppTheme();
  const isClubOwner = user?.role === 'coach' && user?.clubId && (user?.accountType === 'club_owner' || user?.clubRole === 'owner');
  const params = new URLSearchParams(location.search);
  const globalView = params.get('view') === 'global';
  const initialTab = params.get('tab') === 'packs' ? 3 : 0;
  const switchView = view => {
    const next = new URLSearchParams(location.search);
    if (view) next.set('view', view); else next.delete('view');
    navigate({ pathname: location.pathname, search: next.toString() });
  };
  if (!isClubOwner) return <GlobalClientView />;
  if (globalView) return <GlobalClientView onBack={() => switchView(null)} />;
  return <Box bg={theme.pageBg} color={theme.textColor} minH="100vh" p={{ base: 3, md: 6 }}>
    <Box maxW="1200px" mx="auto" bg={theme.surfaceBgStrong} borderRadius="2xl">
      <Suspense fallback={<AppLoading label="Chargement de la fiche client…" />}>
        <ClubAdministrationView key={`${user.uid}:${user.clubId}:${clientId}:${initialTab}`} initialTab={initialTab} embedded client={{ id: clientId }} clubId={user.clubId} urlFor={identityUrl} onClose={() => navigate('/club-dashboard/clients')} onOpenGlobal={() => switchView('global')} />
      </Suspense>
    </Box>
  </Box>;
}
