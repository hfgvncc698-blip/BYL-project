import { attachSwipe, dialTick } from "./session/metricSwipe.js";
import "./ProgramBuilderMotion.css";
import { builderClientChoices, builderClientLabel } from "../utils/builderClientLabel";
import { BuilderModalContent, GoalMenu, SlidingChoices } from "./BuilderSettingsMotion";
import { startEdgeScroll } from "./builderEdgeScroll";
import { movedIndex, useBuilderSessionMotion, useBuilderTabMotion } from "./useBuilderSessionMotion";
import { captureOutgoing, createCardMotion } from "./builderCardMotion";
import TempoInput from "./TempoInput";
import { PROGRAM_GOALS } from "../utils/programGoals";
import { builderControlsCopy } from "../i18n/builderControlsCopy";
import { CARDIO_OPTION_ALIASES, CARDIO_SET_FIELDS, migrateCardioOptions } from '../utils/builderCardioOptions';
import { exerciseParameterLabel } from '../i18n/exerciseParameterCopy';
import { useProgramDraft } from "../hooks/useProgramDraft";
import { programFingerprint } from "../utils/programFingerprint";
import { localSessionStorage } from "../utils/privateStorage.js";
import { EXERCISE_PARAMETER_KEYS, EXERCISE_PARAMETER_LABELS, orderExerciseOptions } from "../utils/exerciseParameterOrder";
import { duplicateBuilderExercise } from "../utils/duplicateBuilderExercise";
import useSessionDraft, { clearSessionDrafts } from "../hooks/useSessionDraft";
// src/components/ProgramBuilder.jsx
import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useTransition,
  useDeferredValue,
  memo,
} from "react";
import {
  Box,
  Button,
  Input,
  usePrefersReducedMotion,
  VStack,
  Text,
  HStack,
  Flex,
  Collapse,
  Checkbox,
  Radio,
  RadioGroup,
  FormControl,
  FormLabel,
  Modal,
  ModalOverlay,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  useDisclosure,
  List,
  ListItem,
  Spinner,
  IconButton,
  useColorModeValue,
  useToast,
  Tag,
  Switch,
  Badge,
  useBreakpointValue,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Textarea,
  Tooltip,
  Menu, MenuButton, MenuList, MenuItem, Portal,
} from "@chakra-ui/react";
import {
  CloseIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  EditIcon,
  InfoOutlineIcon,
} from "@chakra-ui/icons";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import {
  doc,
  onSnapshot,
  collection,
  getDocs,
  query,
  where,
  limit,
  serverTimestamp,
  deleteField,
} from "firebase/firestore";
import { db } from "../firebase";
import { updateProgramDoc as updateDoc } from '../utils/safeProgramWrite';
import { confirmOperation } from "../utils/confirmedOperation";
import { awaitWriteConfirmation } from "../utils/awaitWriteConfirmation";
import { createCycleValidationOperation, cycleValidationLabels } from '../utils/validateCycleDraft';
import { createProgramAssignmentOperation, createProgramCreationOperation } from "../utils/programWriteOperations";
import AssignmentPlacement from './client/AssignmentPlacement';
import { runBuilderPublication } from '../utils/builderPublication';
import { builderPublicationCopy } from '../i18n/builderPublicationCopy';
import {
  MdSettings,
  MdContentCopy,
  MdPersonAdd,
  MdDelete,
  MdSyncAlt,
} from "react-icons/md";
import { FiMoreVertical, FiLink, FiCornerUpRight } from "react-icons/fi";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import ClientCreation from "./ClientCreation";
import { useAuth } from "../AuthContext";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";
import { useAppTheme } from "../styles/appTheme";
import { estimateSessionDurationSeconds, formatDuration, readAutoProgressionEnabled } from "../utils/trainingEngine";
import { canManageProgression, isCoachAssignedProgramme, progressionFlags, readProgressionMode } from "../utils/progressionMode";
import ProgressionModeSelect from "./ProgressionModeSelect";
import {
  findCompletionExerciseSnapshot,
} from "../utils/exerciseHistoryIdentity";
import {
  buildCompletionRecordsFromModifications,
  mergeCompletionHistoryRecords,
} from "../utils/exerciseModificationHistory";
import {
  isBuilderConfiguredDifferentSets,
  selectLatestExercisePerformance,
} from "../utils/playerBuilderSync";
import { applyValidatedSnapshotToAssignedExercise } from "../utils/playerProgramSync";
import { apiFetch } from "../utils/api";
import PageBackButton from "./ui/PageBackButton";

/* ------------------ utils ------------------ */
const PROGRAM_SAVE_TIMEOUT_MS = 5000;
const PROGRAM_SYNC_TIMEOUT_MS = 12000;
function saveWithTimeout(request, timeoutMs = PROGRAM_SAVE_TIMEOUT_MS) {
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      const error = new Error("program-save-timeout");
      error.code = "program-save-timeout";
      reject(error);
    }, timeoutMs);
  });

  return Promise.race([request, timeout]).finally(() => clearTimeout(timeoutId));
}

async function syncAssignedPrograms(programId) {
  if (!programId) return { ok: true, syncedAssignments: 0 };
  return saveWithTimeout(
    apiFetch(`/programs/${encodeURIComponent(programId)}/sync-assignments`, {
      method: "POST",
      timeoutMs: PROGRAM_SYNC_TIMEOUT_MS,
    }),
    PROGRAM_SYNC_TIMEOUT_MS
  );
}

function useRafCallback(fn) {
  const ref = useRef(0);
  return useCallback(
    (...args) => {
      cancelAnimationFrame(ref.current);
      ref.current = requestAnimationFrame(() => fn(...args));
    },
    [fn]
  );
}

/** petites utils */
const sectionDefs = [
  { key: "echauffement", labelKey: "programBuilder.sections.warmup" },
  { key: "corps", labelKey: "programBuilder.sections.main" },
  { key: "bonus", labelKey: "programBuilder.sections.bonus" },
  { key: "retourCalme", labelKey: "programBuilder.sections.cooldown" },
];

const allOptions = EXERCISE_PARAMETER_LABELS;

/**
 * ✅ Defaults :
 * - musculation : reps / séries / repos / charge
 * - cardio + gainage + isométriques : durée / séries / repos
 */
const defaultOptions = {
  musculation: ["Répétitions", "Séries", "Repos (min:sec)", "Charge (kg)"],
  cardio: ["Durée (min:sec)", "Séries", "Repos (min:sec)"],
  "mobilisation articulaire": ["Durée (min:sec)", "Séries", "Repos (min:sec)"],
  stretching: ["Durée (min:sec)", "Séries", "Repos (min:sec)"],
  ergometre: ["Durée (min:sec)", "Séries", "Repos (min:sec)", "Watts", "Distance"],
  gainage: ["Durée (min:sec)", "Séries", "Repos (min:sec)"],
  isometrique: ["Durée (min:sec)", "Séries", "Repos (min:sec)"],
};

const optionAliasesForSave = {
  ...CARDIO_OPTION_ALIASES,
  "Séries": ["series", "séries", "set", "nb_series", "serie", "série"],
  "Répétitions": ["repetitions", "répétitions", "reps", "rep", "nb_reps", "repetition", "répétition"],
  "Repos (min:sec)": ["repos", "rest", "pause", "recup", "récup", "temps_repos"],
  "Durée (min:sec)": ["duree", "durée", "duration", "time", "temps", "temps_effort"],
  "Inclinaison (%)": ["inclinaison", "incline", "slope", "pente"],
  Résistance: CARDIO_OPTION_ALIASES.Résistance,
  Watts: ["watt", "watts", "power", "puissance"],
  "Objectif Calories": ["calories", "objectif_calories", "objectif calories", "kcal"],
  "Charge (kg)": ["charge", "poids", "weight", "load", "Charge"],
  Tempo: ["tempo", "tempo_pattern", "cadence"],
  Vitesse: ["vitesse", "speed", "kmh", "km/h"],
  Distance: ["distance", "dist", "metrage", "m", "meters", "metres", "km"],
  Intensité: ["intensite", "intensity", "rpe", "percent_1rm"],
};

const advancedSetOptions = [
  ...Object.entries(CARDIO_SET_FIELDS).map(([label, field]) => ({ label, fields: [field, label, ...CARDIO_OPTION_ALIASES[label]] })),
  { label: "Répétitions", fields: ["reps", "repetitions"] },
  { label: "Charge (kg)", fields: ["chargeKg", "charge", "poids", "weight"] },
  { label: "Repos (min:sec)", fields: ["restSec", "rest", "repos"] },
  { label: "Durée (min:sec)", fields: ["durationSec", "duration", "temps"] },
  { label: "Vitesse", fields: ["speedKmh", "speed", "vitesse"] },
  { label: "Inclinaison (%)", fields: ["inclinePct", "inclinaison", "incline", "slope"] },
  { label: "Résistance", fields: ["resistance"] },
  { label: "Watts", fields: ["watts", "watt", "power"] },
  { label: "Distance", fields: ["distance"] },
  { label: "Objectif Calories", fields: ["calories"] },
  { label: "Intensité", fields: ["intensity", "intensite"] },
  { label: "Tempo", fields: ["tempo"] },
];

const norm = (s = "") =>
  String(s).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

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

const isLegacyAutoName = (existingName, objectifUIKey, objectifFallback, nbSeances) => {
  const n = Number(nbSeances) || 1;
  const candidateNew = normalizeNameForCompare(
    makeDefaultProgramName(objectifUIKey, objectifFallback, n)
  );

  const old1 = normalizeNameForCompare(`${objectifFallback || ""} — ${n}x/Sem`);
  const old2 = normalizeNameForCompare(`${objectifFallback || ""} — ${n}x/sem`);
  const old3 = normalizeNameForCompare(`${objectifFallback || ""} - ${n}x/Sem`);
  const old4 = normalizeNameForCompare(`${objectifFallback || ""} - ${n}x/sem`);

  const cur = normalizeNameForCompare(existingName);

  if (!cur) return true;
  if (cur === candidateNew) return true;
  if (cur === old1 || cur === old2 || cur === old3 || cur === old4) return true;
  if (objectifFallback && cur === normalizeNameForCompare(objectifFallback)) return true;

  return false;
};

/** nombre | "mm:ss" | "1 min 30 sec" => secondes */
function toSeconds(val) {
  if (val == null) return 0;
  if (typeof val === "number" && !isNaN(val)) return val;
  if (typeof val === "string") {
    const m1 = val.match(/(\d+)\s*min/i);
    const s1 = val.match(/(\d+)\s*sec/i);
    if (m1 || s1) return (m1 ? +m1[1] * 60 : 0) + (s1 ? +s1[1] : 0);
    if (/^\d+:\d+$/.test(val)) {
      const [mm, ss] = val.split(":").map(Number);
      return (mm || 0) * 60 + (ss || 0);
    }
    const n = Number(val.replace(",", "."));
    return isNaN(n) ? 0 : n;
  }
  return 0;
}

function formatMinSec(v) {
  const n = Math.max(0, Number(v) || 0);
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${m ? m + " min " : ""}${s ? s + " sec" : !m ? "0 sec" : ""}`.trim();
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value?.toDate === "function") return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatHistoryNumber(value, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(digits)));
}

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

function isValidatedCompletionRecord(record = {}) {
  const status = String(record?.status || "").trim().toLowerCase();
  return (
    !record?.isPartial &&
    (
      status === "validée" ||
      status === "validee" ||
      status === "done" ||
      status === "completed" ||
      status === "terminée" ||
      status === "terminee" ||
      Boolean(record?.dateEffectuee) ||
      Boolean(record?.validatedAt) ||
      Boolean(record?.completedAt)
    )
  );
}

function getCompletionRecordDate(record = {}) {
  return (
    toDate(record?.dateEffectuee) ||
    toDate(record?.completedAt) ||
    toDate(record?.validatedAt) ||
    toDate(record?.updatedAt) ||
    toDate(record?.createdAt) ||
    toDate(record?.startedAt)
  );
}

function getHistoryFieldLabel(label = "", t) {
  const translate = typeof t === "function" ? t : (_key, fallback) => fallback;
  const labels = {
    "Répétitions": translate("sessionPlayer.historyFields.repetitions", "Répétitions"),
    "Charge (kg)": translate("sessionPlayer.historyFields.loadKg", "Charge (kg)"),
    "Durée (min:sec)": translate("sessionPlayer.historyFields.duration", "Durée"),
    "Repos (min:sec)": translate("sessionPlayer.historyFields.rest", "Repos"),
    Distance: translate("sessionPlayer.historyFields.distance", "Distance"),
    Vitesse: translate("sessionPlayer.historyFields.speed", "Vitesse"),
    "Inclinaison (%)": translate("sessionPlayer.historyFields.incline", "Inclinaison"),
    "Objectif Calories": translate("sessionPlayer.historyFields.calories", "Calories"),
    Résistance: translate("sessionPlayer.historyFields.resistance", "Résistance"),
    Watts: translate("sessionPlayer.historyFields.watts", "Watts"),
    Intensité: translate("sessionPlayer.historyFields.intensity", "Intensité"),
    Tempo: translate("sessionPlayer.historyFields.tempo", "Tempo"),
  };
  return labels[label] || label;
}

function getHistoryMainLine(snapshot = {}, t) {
  const top = snapshot?.summary?.topSet || {};
  const charge = Number(top.chargeKg);
  const reps = Number(top.reps);
  if (Number.isFinite(charge) && charge > 0 && Number.isFinite(reps) && reps > 0) {
    return t("sessionPlayer.weightXRepsLabel", "{{weight}} kg x {{reps}} reps", {
      weight: formatHistoryNumber(charge),
      reps: formatHistoryNumber(reps, 0),
    });
  }
  if (Number.isFinite(charge) && charge > 0) return `${formatHistoryNumber(charge)} kg`;
  if (Number.isFinite(reps) && reps > 0) {
    return t("sessionPlayer.repsValue", "{{reps}} reps", {
      reps: formatHistoryNumber(reps, 0),
    });
  }
  const duration = Number(top.durationSec || snapshot?.sets?.[0]?.durationSec);
  if (Number.isFinite(duration) && duration > 0) return formatMinSec(duration);
  const distance = Number(top.distance || snapshot?.sets?.[0]?.distance);
  if (Number.isFinite(distance) && distance > 0) return `${formatHistoryNumber(distance)} m`;
  const firstValue = (snapshot?.sets || [])
    .flatMap((set) => Object.values(set?.values || {}))
    .find((entry) => entry?.display);
  if (firstValue) return `${getHistoryFieldLabel(firstValue.label, t)} : ${firstValue.display}`;
  return "";
}

function getHistoryPrScore(snapshot = {}) {
  const sets = Array.isArray(snapshot?.sets) ? snapshot.sets : [];
  const bestStrength = getBestStrengthSet(snapshot)?.estimatedOneRepMax || 0;
  if (bestStrength > 0) return bestStrength;

  const topSet = snapshot?.summary?.topSet || sets[0] || {};
  return Math.max(
    Number(topSet.chargeKg) || 0,
    Number(topSet.reps) || 0,
    Number(topSet.distance) || 0,
    Number(topSet.speed) || 0,
    Number(topSet.durationSec) || 0
  );
}

function getBuilderHistoryColumns(items = [], t) {
  const preferredLabels = [
    "Répétitions",
    "Charge (kg)",
    "Durée (min:sec)",
    "Repos (min:sec)",
    "Distance",
    "Vitesse",
    "Inclinaison (%)",
    "Objectif Calories",
    "Résistance",
    "Watts",
    "Intensité",
    "Tempo",
  ];
  const sets = items.flatMap((item) =>
    Array.isArray(item?.snapshot?.sets) ? item.snapshot.sets : []
  );
  const labels = preferredLabels.filter((label) =>
    sets.some((set) => set?.values?.[label])
  );
  return labels.slice(0, 5).map((label) => ({
    key: label,
    label: getHistoryFieldLabel(label, t),
    render: (set) => set?.values?.[label]?.display || "",
  }));
}

const SNAPSHOT_METRIC_FIELDS = {
  "Répétitions": "reps",
  "Charge (kg)": "chargeKg",
  "Durée (min:sec)": "durationSec",
  "Repos (min:sec)": "restSec",
  Distance: "distance",
  Vitesse: "speed",
  "Inclinaison (%)": "incline",
  "Objectif Calories": "calories",
  Résistance: "resistance",
  Watts: "watts",
  Intensité: "intensity",
  Tempo: "tempo",
};

function filterSnapshotToTrackedOptions(snapshot = {}, exercise = {}) {
  const trackedOptions =
    Array.isArray(snapshot?.optionsOrder) && snapshot.optionsOrder.length
      ? snapshot.optionsOrder
      : exercise?.optionsOrder;
  if (!Array.isArray(trackedOptions)) return snapshot;

  const tracked = new Set(trackedOptions);
  const filterSet = (set = {}) => {
    const nextSet = { ...set, values: { ...(set.values || {}) } };
    Object.entries(SNAPSHOT_METRIC_FIELDS).forEach(([label, field]) => {
      if (tracked.has(label)) return;
      delete nextSet.values[label];
      delete nextSet[field];
      if (label === "Repos (min:sec)") {
        delete nextSet.plannedRestSec;
        delete nextSet.actualRestSec;
      }
    });
    return nextSet;
  };

  const sets = (Array.isArray(snapshot?.sets) ? snapshot.sets : []).map(filterSet);
  const summary = { ...(snapshot?.summary || {}) };
  if (summary.topSet) summary.topSet = filterSet(summary.topSet);
  if (!tracked.has("Répétitions")) delete summary.totalReps;
  if (!tracked.has("Répétitions") || !tracked.has("Charge (kg)")) {
    delete summary.totalVolumeKg;
  }
  return { ...snapshot, optionsOrder: [...trackedOptions], sets, summary };
}

function buildExerciseHistoryItemsFromCompletions(completionHistory = [], exercise = {}, t) {
  if (!exercise) return [];
  const rows = (completionHistory || [])
    .flatMap((record) => {
      const snapshot = findCompletionExerciseSnapshot(record, exercise);
      const date = snapshot ? getCompletionRecordDate(record) : null;
      if (!snapshot || !(date instanceof Date)) return [];
      return [{
        id: `${record.id}-${snapshot.exerciseIndex ?? snapshot.exerciseName ?? "exercise"}`,
        recordId: record.id,
        sessionTitle: record.sessionTitle || t("form.session", "Séance"),
        date,
        snapshot: filterSnapshotToTrackedOptions(snapshot, exercise),
      }];
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const scored = rows.map((item) => ({ item, score: getHistoryPrScore(item.snapshot) }));
  const bestScore = scored.reduce((best, row) => Math.max(best, row.score), 0);
  const prIndex = scored.findIndex((row) => bestScore > 0 && row.score === bestScore);

  return scored.map(({ item, score }, index) => ({
    ...item,
    rank: index === prIndex && bestScore > 0 && score === bestScore ? 1 : null,
  }));
}

const PLAYER_VALIDATED_SYNC_META_KEY = "_playerValidatedSync";

function applyValidatedSnapshotToExercise(exercise = {}, source = null) {
  if (!source?.record || !source?.snapshot) return exercise;

  const recordId = String(source.record.id || source.record.completionId || "");
  const completionId = String(source.record.completionId || source.record.id || "");
  if (
    completionId &&
    exercise?.[PLAYER_VALIDATED_SYNC_META_KEY]?.completionId === completionId &&
    Number(exercise?.[PLAYER_VALIDATED_SYNC_META_KEY]?.version) >= 7
  ) {
    return exercise;
  }

  const next = applyValidatedSnapshotToAssignedExercise(exercise, {
    ...source.snapshot,
    completionId,
  });
  if (next === exercise) return exercise;

  const validatedCharge = next.useAdvancedSets
    ? next.sets.some((set) => Number(set?.chargeKg) > 0)
    : Number(next["Charge (kg)"]) > 0;
  if (validatedCharge) clearHistoryLoadMeta(next);

  next[PLAYER_VALIDATED_SYNC_META_KEY] = {
    version: 7,
    recordId,
    completionId,
    completedAt: getCompletionRecordDate(source.record)?.toISOString?.() || "",
  };
  return next;
}

function applyValidatedPerformanceToSessions(
  sourceSessions = [],
  completionRecords = [],
  syncContext = {}
) {
  let updatedCount = 0;
  const sessions = sourceSessions.map((session, sessionIndex) => {
    let nextSession = session;
    const listKeys = session.useSections
      ? sectionDefs.map(({ key }) => key)
      : ["exercises"];
    let exerciseIndex = 0;

    listKeys.forEach((key) => {
      const originalList = session[key] || [];
      const nextList = originalList.map((exercise, sectionIndex) => {
        const source = selectLatestExercisePerformance(completionRecords, exercise, {
          sessionIndex,
          sectionKey: key,
          sectionIndex,
          exerciseIndex,
          programId: syncContext.programId,
          clientId: syncContext.clientId,
        });
        exerciseIndex += 1;
        const nextExercise = applyValidatedSnapshotToExercise(exercise, source);
        if (nextExercise !== exercise) updatedCount += 1;
        return nextExercise;
      });
      if (nextList.some((exercise, index) => exercise !== originalList[index])) {
        if (nextSession === session) nextSession = { ...session };
        nextSession[key] = nextList;
      }
    });
    return nextSession;
  });

  return { sessions: updatedCount ? sessions : sourceSessions, updatedCount };
}

function getProgramSessions(programme = {}) {
  const source = programme?.sessions ?? programme?.seances;
  if (Array.isArray(source)) return source;
  if (!source || typeof source !== "object") return [];
  return Object.entries(source)
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([, session]) => session)
    .filter(Boolean);
}

async function loadClientCompletionHistory(clientId, baseProgramId = null) {
  if (!clientId) return [];

  let programmeIds = baseProgramId ? [baseProgramId] : [];
  const sessionsByProgram = new Map();
  try {
    const programmesSnap = await getDocs(collection(db, "clients", clientId, "programmes"));
    programmesSnap.docs.forEach((docSnap) => {
      sessionsByProgram.set(docSnap.id, getProgramSessions(docSnap.data() || {}));
    });
    programmeIds = Array.from(
      new Set([
        ...programmeIds,
        ...programmesSnap.docs.map((docSnap) => docSnap.id),
      ].filter(Boolean))
    );
  } catch (e) {
    console.warn("load client programmes for builder history error:", e);
  }

  if (!programmeIds.length) return [];

  const historyByProgram = await Promise.all(
    programmeIds.map(async (pid) => {
      try {
        const [snap, modificationsSnap] = await Promise.all([
          getDocs(collection(db, "clients", clientId, "programmes", pid, "sessionsEffectuees")),
          getDocs(collection(db, "clients", clientId, "programmes", pid, "historique_modifications")),
        ]);
        const completions = snap.docs.map((docSnap) => ({
          id: `${pid}:${docSnap.id}`,
          completionId: docSnap.id,
          programId: pid,
          programSessions: sessionsByProgram.get(pid) || [],
          ...docSnap.data(),
        }));
        const modifications = modificationsSnap.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        return mergeCompletionHistoryRecords(
          completions,
          buildCompletionRecordsFromModifications({
            modifications,
            programSessions: sessionsByProgram.get(pid) || [],
            programId: pid,
          })
        );
      } catch (e) {
        console.warn("load builder exercise history error:", e);
        return [];
      }
    })
  );

  return historyByProgram
    .flat()
    .filter(isValidatedCompletionRecord)
    .sort((a, b) => (getCompletionRecordDate(b)?.getTime() || 0) - (getCompletionRecordDate(a)?.getTime() || 0));
}

async function subscribeClientCompletionHistory(clientId, baseProgramId, onRows, onError) {
  if (!clientId) return () => {};
  let active = true;

  let programmeIds = baseProgramId ? [baseProgramId] : [];
  const sessionsByProgram = new Map();
  try {
    const programmesSnap = await getDocs(collection(db, "clients", clientId, "programmes"));
    programmesSnap.docs.forEach((docSnap) => {
      sessionsByProgram.set(docSnap.id, getProgramSessions(docSnap.data() || {}));
    });
    programmeIds = Array.from(
      new Set([
        ...programmeIds,
        ...programmesSnap.docs.map((docSnap) => docSnap.id),
      ].filter(Boolean))
    );
  } catch (error) {
    onError?.(error);
  }

  if (!programmeIds.length) {
    onRows?.([]);
    return () => {};
  }

  const rowsByProgram = new Map();
  const modificationsByProgram = new Map();
  let publishTimer = null;
  const publishNow = () => {
    publishTimer = null;
    if (!active) return;
    const rows = Array.from(new Set([
      ...rowsByProgram.keys(),
      ...modificationsByProgram.keys(),
    ])).flatMap((pid) => mergeCompletionHistoryRecords(
      rowsByProgram.get(pid) || [],
      buildCompletionRecordsFromModifications({
        modifications: modificationsByProgram.get(pid) || [],
        programSessions: sessionsByProgram.get(pid) || [],
        programId: pid,
      })
    ))
      .filter(isValidatedCompletionRecord)
      .sort((a, b) => (getCompletionRecordDate(b)?.getTime() || 0) - (getCompletionRecordDate(a)?.getTime() || 0));
    onRows?.(rows);
  };

  // Initial history reads often finish together on a fresh computer. Merge
  // that burst once instead of recalculating every exercise for every response.
  const publish = () => {
    if (!active || publishTimer !== null) return;
    publishTimer = setTimeout(publishNow, 50);
  };

  const unsubscribers = programmeIds.map((pid) => {
    getDocs(collection(db, "clients", clientId, "programmes", pid, "historique_modifications"))
      .then((snap) => {
        if (!active) return;
        modificationsByProgram.set(
          pid,
          snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        );
        publish();
      })
      .catch((error) => {
        if (active) onError?.(error);
      });

    return onSnapshot(
      collection(db, "clients", clientId, "programmes", pid, "sessionsEffectuees"),
      (snap) => {
        rowsByProgram.set(
          pid,
          snap.docs.map((docSnap) => ({
            id: `${pid}:${docSnap.id}`,
            completionId: docSnap.id,
            programId: pid,
            programSessions: sessionsByProgram.get(pid) || [],
            ...docSnap.data(),
          }))
        );
        publish();
      },
      (error) => onError?.(error)
    );
  });

  return () => {
    active = false;
    clearTimeout(publishTimer);
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}

/* ======= conversions & préférences d’unités ======= */
const KG_TO_LB = 2.20462262185;
const KMH_TO_MPH = 0.621371192237334;
const kgToLb = (kg) => +(((Number(kg) || 0) * KG_TO_LB).toFixed(2));
const lbToKg = (lb) => +(((Number(lb) || 0) / KG_TO_LB).toFixed(2));
const kmhToMph = (k) => +(((Number(k) || 0) * KMH_TO_MPH).toFixed(2));
const mphToKmh = (m) => +(((Number(m) || 0) / KMH_TO_MPH).toFixed(2));
const round = (n, p = 2) => Math.round((Number(n) || 0) * 10 ** p) / 10 ** p;

/* ======= distance conversions ======= */
const M_TO_MI = 0.000621371192237334;
const mToMi = (m) => +(((Number(m) || 0) * M_TO_MI).toFixed(3));
const miToM = (mi) => +(((Number(mi) || 0) / M_TO_MI).toFixed(0));

const RM_PERCENT_TABLE = [
  { reps: 1, percent: 100 },
  { reps: 2, percent: 96.9 },
  { reps: 3, percent: 93.1 },
  { reps: 4, percent: 89.8 },
  { reps: 5, percent: 87.4 },
  { reps: 6, percent: 85.8 },
  { reps: 7, percent: 82.9 },
  { reps: 8, percent: 80.4 },
  { reps: 9, percent: 78.6 },
  { reps: 10, percent: 76.2 },
  { reps: 15, percent: 70 },
  { reps: 20, percent: 65 },
  { reps: 25, percent: 60 },
];

const RM_DISPLAY_REPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25];
const HISTORY_LOAD_INCREMENT_KG = 0.5;
const HISTORY_LOAD_META_KEY = "_historyLoadAuto";

function getOneRmPercentForReps(repsValue) {
  const reps = parseNumberish(repsValue);
  if (!Number.isFinite(reps) || reps <= 0) return null;
  const exact = RM_PERCENT_TABLE.find((entry) => entry.reps === reps);
  if (exact) return exact.percent;
  const lower = [...RM_PERCENT_TABLE].reverse().find((entry) => entry.reps < reps);
  const upper = RM_PERCENT_TABLE.find((entry) => entry.reps > reps);
  if (lower && upper) {
    const ratio = (reps - lower.reps) / (upper.reps - lower.reps);
    return lower.percent + (upper.percent - lower.percent) * ratio;
  }
  return 100 / (1 + reps / 30);
}

const roundToHalfKg = (value) => Math.round((Number(value) || 0) * 2) / 2;

function estimateOneRepMaxFromSet(set = {}) {
  const charge = parseNumberish(set?.chargeKg);
  const reps = parseNumberish(set?.reps);
  const percent = getOneRmPercentForReps(reps);
  if (!Number.isFinite(charge) || charge <= 0 || !percent) return 0;
  return charge / (percent / 100);
}

function getBestStrengthSet(snapshot = {}) {
  const sets = Array.isArray(snapshot?.sets) ? snapshot.sets : [];
  return sets.reduce((best, set) => {
    const estimate = estimateOneRepMaxFromSet(set);
    if (estimate <= 0) return best;
    if (!best || estimate > best.estimatedOneRepMax) {
      return { set, estimatedOneRepMax: estimate };
    }
    return best;
  }, null);
}

function getRmEstimateRows(snapshot = {}) {
  const best = getBestStrengthSet(snapshot);
  if (!best?.estimatedOneRepMax) return [];
  return RM_DISPLAY_REPS.map((reps) => {
    const percent = getOneRmPercentForReps(reps);
    return {
      reps,
      percent,
      chargeKg: roundToHalfKg(best.estimatedOneRepMax * (percent / 100)),
    };
  });
}

function getBestHistoryStrengthSource(historyItems = []) {
  return historyItems
    .flatMap((item) => {
      const best = getBestStrengthSet(item?.snapshot || {});
      return best
        ? [{
            ...best,
            item,
          }]
        : [];
    })
    .reduce((best, source) => {
      if (!best || source.estimatedOneRepMax > best.estimatedOneRepMax) return source;
      return best;
    }, null);
}

function suggestHistoryLoadForReps(historyItems = [], targetReps) {
  const reps = parseNumberish(targetReps);
  if (!Number.isFinite(reps) || reps <= 0) return null;

  const source = getBestHistoryStrengthSource(historyItems);
  const percent = getOneRmPercentForReps(reps);
  if (!source?.estimatedOneRepMax || !percent) return null;

  const load = source.estimatedOneRepMax * (percent / 100);
  const rounded = Math.round(load / HISTORY_LOAD_INCREMENT_KG) * HISTORY_LOAD_INCREMENT_KG;
  if (rounded <= 0) return null;

  return {
    chargeKg: round(rounded, 2),
    meta: {
      applied: true,
      method: "berger",
      source: "client_history",
      targetReps: reps,
      suggestedKg: round(rounded, 2),
      percentOneRm: round(percent, 2),
      baseChargeKg: round(parseNumberish(source.set?.chargeKg) || 0, 2),
      baseReps: parseNumberish(source.set?.reps) || 0,
      estimatedOneRepMaxKg: round(source.estimatedOneRepMax, 2),
      sessionTitle: source.item?.sessionTitle || "",
      recordId: source.item?.recordId || source.item?.id || "",
    },
  };
}

function withChargeOptionEnabled(ex = {}) {
  const next = { ...ex };
  const optionsOrder = Array.isArray(next.optionsOrder) ? [...next.optionsOrder] : [];
  if (!optionsOrder.includes("Charge (kg)")) {
    const repsIndex = optionsOrder.indexOf("Répétitions");
    optionsOrder.splice(repsIndex >= 0 ? repsIndex + 1 : optionsOrder.length, 0, "Charge (kg)");
    next.optionsOrder = optionsOrder;
  }
  return next;
}

function applyHistoryLoadToExercise(ex = {}, completionHistory = [], t) {
  if (ex.cyclePrescription) return { exercise: ex, appliedCount: 0 };
  const historyItems = buildExerciseHistoryItemsFromCompletions(completionHistory, ex, t);
  if (!historyItems.length) return { exercise: ex, appliedCount: 0 };

  // Une charge déjà saisie par le coach reste toujours prioritaire.
  // Les calculs RM ne sont que des indications et ne doivent pas l'écraser.
  const hasManualGlobalLoad = Number(ex?.["Charge (kg)"]) > 0 && !ex?.[HISTORY_LOAD_META_KEY]?.applied;
  if (hasManualGlobalLoad) return { exercise: ex, appliedCount: 0 };

  let next = structuredClone(ex);
  let appliedCount = 0;

  if (next.useAdvancedSets && Array.isArray(next.sets) && next.sets.length) {
    const globalReps = parseNumberish(next["Répétitions"]) || 0;
    const sets = next.sets.map((set) => {
      const targetReps = parseNumberish(set?.reps) || globalReps;
      const suggested = suggestHistoryLoadForReps(historyItems, targetReps);
      const hasManualSetLoad = Number(set?.chargeKg) > 0 && !next?.[HISTORY_LOAD_META_KEY]?.applied;
      if (suggested == null || hasManualSetLoad) return set;
      appliedCount += 1;
      return { ...(set || {}), chargeKg: 0 };
    });

    if (!appliedCount) return { exercise: ex, appliedCount: 0 };
    next = withChargeOptionEnabled(next);
    next.sets = sets;
    next["Charge (kg)"] = 0;
    const firstMeta = next.sets
      .map((set) => suggestHistoryLoadForReps(historyItems, parseNumberish(set?.reps) || globalReps)?.meta)
      .find(Boolean);
    if (firstMeta) {
      next[HISTORY_LOAD_META_KEY] = {
        ...firstMeta,
        perSet: next.sets
          .map((set, setIndex) => {
            const setMeta = suggestHistoryLoadForReps(historyItems, parseNumberish(set?.reps) || globalReps)?.meta;
            return setMeta ? { setIndex: setIndex + 1, ...setMeta } : null;
          })
          .filter(Boolean),
      };
    }
    next.seriesDetails = seriesDetailsFromSets(next.sets, next.optionsOrder);
    return { exercise: next, appliedCount };
  }

  const suggested = suggestHistoryLoadForReps(historyItems, next["Répétitions"]);
  if (suggested == null) return { exercise: ex, appliedCount: 0 };

  next = withChargeOptionEnabled(next);
  next["Charge (kg)"] = 0;
  next[HISTORY_LOAD_META_KEY] = suggested.meta;
  if (Array.isArray(next.sets) && next.sets.length) {
    next.sets = next.sets.map((set) => ({ ...(set || {}), chargeKg: 0 }));
  }
  return { exercise: next, appliedCount: 1 };
}

function applyHistoryLoadsToSessions(sourceSessions = [], completionHistory = [], t) {
  let appliedCount = 0;
  const sessionsWithLoads = applyAutoSessionNumbering(sourceSessions, t).map((sess) => {
    const s = structuredClone(sess);
    if (s.useSections) {
      sectionDefs.forEach(({ key }) => {
        s[key] = (s[key] || []).map((ex) => {
          const result = applyHistoryLoadToExercise(ex, completionHistory, t);
          appliedCount += result.appliedCount;
          return serializeExerciseForSave(result.exercise);
        });
      });
    } else {
      s.exercises = (s.exercises || []).map((ex) => {
        const result = applyHistoryLoadToExercise(ex, completionHistory, t);
        appliedCount += result.appliedCount;
        return serializeExerciseForSave(result.exercise);
      });
    }
    return s;
  });

  return { sessions: sessionsWithLoads, appliedCount };
}

function clearHistoryLoadMeta(ex = {}) {
  if (ex && Object.prototype.hasOwnProperty.call(ex, HISTORY_LOAD_META_KEY)) {
    delete ex[HISTORY_LOAD_META_KEY];
  }
}

/* ======= display units stored at program level ======= */
const DEFAULT_DISPLAY_UNITS = {
  weight: "kg",
  speed: "kmh",
  distance: "m",
};

function sanitizeDisplayUnits(units = {}) {
  return {
    weight: ["kg", "lbs"].includes(units?.weight) ? units.weight : DEFAULT_DISPLAY_UNITS.weight,
    speed: ["kmh", "mph"].includes(units?.speed) ? units.speed : DEFAULT_DISPLAY_UNITS.speed,
    distance: ["m", "mi"].includes(units?.distance)
      ? units.distance
      : DEFAULT_DISPLAY_UNITS.distance,
  };
}

function readDisplayUnits(data = {}) {
  return sanitizeDisplayUnits(data?.displayUnits || {});
}

function sanitizeActiveWeeks(value) {
  return Math.max(1, Math.min(52, Math.round(Number(value) || 4)));
}

const PROGRESSION_STRATEGIES = ["secure", "linear", "undulating"];

const sanitizeProgressionStrategy = (value) =>
  PROGRESSION_STRATEGIES.includes(value) ? value : "linear";

const formatDeltaPct = (value) => {
  const n = Number(value) || 0;
  if (!n) return "0%";
  return `${n > 0 ? "+" : ""}${String(n).replace(".", ",")}%`;
};

function buildProgressionPlan(activeWeeks, strategyValue) {
  const weeks = sanitizeActiveWeeks(activeWeeks);
  const strategy = sanitizeProgressionStrategy(strategyValue);
  return Array.from({ length: weeks }, (_, index) => {
    const week = index + 1;
    const isLastDeload = weeks >= 4 && week === weeks;

    if (strategy === "linear") {
      return {
        week,
        phase: week === 1 ? "base" : "progression",
        loadDeltaPct: Math.min(10, index * 2.5),
        volumeDeltaPct: week <= 2 ? 0 : Math.min(10, (week - 2) * 5),
        recoveryDeltaPct: 0,
      };
    }

    if (strategy === "undulating") {
      const cycle = index % 3;
      if (cycle === 0) {
        return { week, phase: "volume", loadDeltaPct: 0, volumeDeltaPct: 8, recoveryDeltaPct: 0 };
      }
      if (cycle === 1) {
        return { week, phase: "intensity", loadDeltaPct: 5, volumeDeltaPct: -5, recoveryDeltaPct: 5 };
      }
      return { week, phase: "consolidation", loadDeltaPct: 2.5, volumeDeltaPct: 0, recoveryDeltaPct: 0 };
    }

    if (isLastDeload) {
      return { week, phase: "deload", loadDeltaPct: -8, volumeDeltaPct: -15, recoveryDeltaPct: 10 };
    }
    if (week === 1) {
      return { week, phase: "adaptation", loadDeltaPct: 0, volumeDeltaPct: 0, recoveryDeltaPct: 0 };
    }
    if (week === 2) {
      return { week, phase: "progression", loadDeltaPct: 2.5, volumeDeltaPct: 0, recoveryDeltaPct: 0 };
    }
    return { week, phase: "overload", loadDeltaPct: 5, volumeDeltaPct: 5, recoveryDeltaPct: 5 };
  });
}

const buildProgressionTemplateData = (strategyValue) => {
  const strategy = sanitizeProgressionStrategy(strategyValue);
  return {
    progressionStrategy: strategy,
    progressionTemplate: {
      strategy,
      generatedOnAssign: true,
      mode: "template",
    },
    progression: {
      strategy,
      mode: "template",
    },
  };
};

const buildProgressionTemplateUpdate = (strategyValue) => ({
  ...buildProgressionTemplateData(strategyValue),
  progressionPlan: deleteField(),
});

const buildAssignedProgressionUpdate = (strategyValue, plan = []) => {
  const strategy = sanitizeProgressionStrategy(strategyValue);
  const cleanPlan = Array.isArray(plan) ? plan : [];
  return {
    progressionStrategy: strategy,
    progressionTemplate: {
      strategy,
      generatedOnAssign: true,
      mode: "template",
    },
    progressionPlan: cleanPlan,
    progression: {
      strategy,
      mode: "assigned",
      plan: cleanPlan,
    },
  };
};

/* ===================== PATCH LECTURE DONNÉES ===================== */
const parseNumberish = (v) => {
  if (v == null || v === "") return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(String(v).replace(",", ".").trim());
  return Number.isFinite(n) ? n : null;
};

function coerceDurationSeconds(val) {
  if (val == null || val === "") return null;

  // Cas string
  if (typeof val === "string") {
    const s = val.trim();
    if (!s) return null;

    // formats explicites → OK
    if (/^\d+:\d+$/.test(s) || /min|sec/i.test(s)) {
      return toSeconds(s);
    }

    // sinon → on considère que c’est en secondes
    const n = Number(s.replace(",", "."));
    return Number.isFinite(n) ? Math.round(n) : null;
  }

  // Cas number → on garde tel quel (EN SECONDES)
  if (typeof val === "number" && Number.isFinite(val)) {
    return Math.round(val);
  }

  // fallback
  const pn = parseNumberish(val);
  return pn == null ? null : Math.round(pn);
}

function migrateAliases(ex = {}) {
  const out = migrateCardioOptions(structuredClone(ex || {}));

  const findAliasKey = (aliases = []) => {
    const keys = Object.keys(out || {});
    const map = new Map(keys.map((k) => [norm(k), k]));
    for (const a of aliases) {
      const hit = map.get(norm(a));
      if (hit) return hit;
    }
    return null;
  };

  if (out["Charge (kg)"] == null) {
    const k = findAliasKey(["charge", "poids", "weight", "load", "Charge"]);
    if (k) {
      const n = parseNumberish(out[k]);
      if (n != null) out["Charge (kg)"] = n;
    }
  }

  if (out["Répétitions"] == null) {
    const k = findAliasKey([
      "repetitions",
      "répétitions",
      "reps",
      "rep",
      "nb_reps",
      "repetition",
      "répétition",
    ]);
    if (k) {
      const n = parseNumberish(out[k]);
      if (n != null) out["Répétitions"] = n;
    }
  }

  if (out["Séries"] == null) {
    const k = findAliasKey([
      "series",
      "séries",
      "sets",
      "set",
      "nb_series",
      "serie",
      "série",
    ]);
    if (k) {
      const n = parseNumberish(out[k]);
      if (n != null) out["Séries"] = n;
    }
  }

  if (out["Repos (min:sec)"] == null) {
    const k = findAliasKey([
      "repos",
      "rest",
      "pause",
      "recup",
      "récup",
      "récupération",
      "recuperation",
      "temps_repos",
    ]);
    if (k) {
      const sec = toSeconds(out[k]);
      out["Repos (min:sec)"] = Number(sec) || 0;
    }
  } else if (typeof out["Repos (min:sec)"] === "string") {
    out["Repos (min:sec)"] = Number(toSeconds(out["Repos (min:sec)"])) || 0;
  }

  if (out["Durée (min:sec)"] == null) {
    const k = findAliasKey(["durée", "duree", "duration", "time", "temps", "temps_effort"]);
    if (k) {
      const sec = coerceDurationSeconds(out[k], out);
      out["Durée (min:sec)"] = sec != null ? sec : 0;
    }
  } else {
    const sec = coerceDurationSeconds(out["Durée (min:sec)"], out);
    out["Durée (min:sec)"] = sec != null ? sec : 0;
  }

  if (out["Vitesse"] == null) {
    const k = findAliasKey(["vitesse", "speed", "kmh", "km/h"]);
    if (k) {
      const n = parseNumberish(out[k]);
      if (n != null) out["Vitesse"] = n;
    }
  }

  if (out["Distance"] == null) {
    const k = findAliasKey(["distance", "dist"]);
    if (k) {
      const n = parseNumberish(out[k]);
      if (n != null) out["Distance"] = n;
    }
  }

  if (out.Tempo == null) {
    const key = findAliasKey(["tempo", "tempo_pattern", "cadence"]);
    if (key) out.Tempo = out[key];
  }

  const simpleNumberAliases = [
    ["Inclinaison (%)", ["inclinaison", "incline", "slope"]],
    ["Intensité", ["intensite", "intensity"]],
    ["Watts", ["watt", "power", "puissance"]],
    ["Résistance", ["resistance"]],
    ["Objectif Calories", ["calories", "objectif_calories", "objectif calories"]],
  ];

  simpleNumberAliases.forEach(([canon, aliases]) => {
    if (out[canon] == null) {
      const k = findAliasKey(aliases);
      if (k) {
        const n = parseNumberish(out[k]);
        if (n != null) out[canon] = n;
      }
    }
  });

  return out;
}

/* --------- Sets helpers --------- */
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function makeEmptySets(n = 0) {
  const L = Math.max(0, Number(n) || 0);
  return Array.from({ length: L }, () => ({ _id: uid() }));
}

function ensureSetsLengthPure(ex) {
  const out = { ...(ex || {}) };

  const useAdv = !!out.useAdvancedSets;
  const currentSets = Array.isArray(out.sets)
    ? out.sets.map((s) => (s && s._id ? s : { _id: uid(), ...(s || {}) }))
    : [];

  if (useAdv) {
    const safeSets = currentSets.length ? currentSets : makeEmptySets(1);
    out.sets = safeSets;
    out["Séries"] = safeSets.length;
    return out;
  }

  const n = Math.max(0, Number(out["Séries"]) || 0);
  let sets = currentSets;

  if (sets.length < n) sets = [...sets, ...makeEmptySets(n - sets.length)];
  if (sets.length > n) sets = sets.slice(0, n);

  out.sets = sets;
  out["Séries"] = n;

  return out;
}

function fillSetsFromGlobalsPure(ex) {
  const out = ensureSetsLengthPure(ex);
  const reps = Number(out["Répétitions"]) || 0;
  const kg = Number(out["Charge (kg)"]) || 0;
  const rest = toSeconds(out["Repos (min:sec)"] || 0);
  const dur = toSeconds(out["Durée (min:sec)"] || 0);
  const vKmh = Number(out["Vitesse"]) || 0;
  const inclinePct = Number(out["Inclinaison (%)"]) || 0;

  out.sets = (out.sets || []).map((s, i) => ({
    _id: s._id || uid(),
    ...s,
    ...Object.fromEntries(Object.entries(CARDIO_SET_FIELDS).map(([label, field]) => [field, out[label] ?? s[field] ?? 0])),
    tempo: out.Tempo ?? s.tempo ?? 0,
    reps: reps || s.reps || 0,
    chargeKg: kg || s.chargeKg || 0,
    restSec: i < out.sets.length - 1 ? rest || s.restSec || 0 : s.restSec || 0,
    durationSec: dur || s.durationSec || 0,
    speedKmh: vKmh || s.speedKmh || 0,
    inclinePct: inclinePct || s.inclinePct || 0,
  }));
  return out;
}

/* --------- SessionPlayer compatibility --------- */
const getSeriesDiffFlag = (ex) => isBuilderConfiguredDifferentSets(ex);

const getSeriesDetails = (ex) =>
  Array.isArray(ex?.seriesDetails)
    ? ex.seriesDetails
    : Array.isArray(ex?.series_sets)
    ? ex.series_sets
    : null;

function setsFromSeriesDetails(details = []) {
  return (details || []).map((d) => ({
    _id: uid(),
    ...Object.fromEntries(Object.entries(CARDIO_SET_FIELDS).map(([label, field]) => [field, d?.[label] ?? d?.[field] ?? 0])),
    tempo: d?.Tempo ?? d?.tempo ?? d?.tempo_pattern ?? d?.cadence ?? 0,
    reps: Number(d?.["Répétitions"] ?? d?.reps ?? 0) || 0,
    chargeKg: Number(d?.["Charge (kg)"] ?? d?.charge ?? d?.poids ?? 0) || 0,
    restSec: toSeconds(d?.["Repos (min:sec)"] ?? d?.repos ?? d?.rest ?? 0) || 0,
    durationSec:
      toSeconds(d?.["Durée (min:sec)"] ?? d?.duree ?? d?.temps ?? d?.time ?? 0) || 0,
    speedKmh: Number(d?.["Vitesse"] ?? d?.vitesse ?? d?.speed ?? 0) || 0,
    inclinePct: Number(d?.["Inclinaison (%)"] ?? d?.inclinaison ?? d?.incline ?? d?.slope ?? 0) || 0,
  }));
}

function seriesDetailsFromSets(sets = [], optionsOrder = []) {
  const hasExplicitOptions = Array.isArray(optionsOrder);
  const active = new Set(hasExplicitOptions ? optionsOrder : []);
  const include = (label) => !hasExplicitOptions || active.has(label);

  return (sets || []).map((s) => {
    const out = {};
    Object.entries(CARDIO_SET_FIELDS).forEach(([label, field]) => { if (include(label)) out[label] = s?.[field] ?? 0; });
    if (include("Tempo")) out.Tempo = s?.tempo ?? 0;
    if (include("Répétitions")) out["Répétitions"] = Number(s?.reps ?? 0) || 0;
    if (include("Charge (kg)")) out["Charge (kg)"] = Number(s?.chargeKg ?? 0) || 0;
    if (include("Repos (min:sec)")) out["Repos (min:sec)"] = Number(s?.restSec ?? 0) || 0;
    if (include("Durée (min:sec)")) out["Durée (min:sec)"] = Number(s?.durationSec ?? 0) || 0;
    if (include("Vitesse")) out.Vitesse = Number(s?.speedKmh ?? 0) || 0;
    if (include("Inclinaison (%)")) out["Inclinaison (%)"] = Number(s?.inclinePct ?? 0) || 0;
    return out;
  });
}

function pruneUncheckedOptionsForSave(ex) {
  if (!Array.isArray(ex?.optionsOrder)) return ex;

  const active = new Set(orderExerciseOptions(ex.optionsOrder));
  if (ex.optionsEnabled) {
    ex.optionsEnabled = { ...ex.optionsEnabled };
    EXERCISE_PARAMETER_LABELS.forEach((label, index) => { ex.optionsEnabled[EXERCISE_PARAMETER_KEYS[index]] = active.has(label); });
  }

  allOptions.forEach((label) => {
    if (active.has(label)) return;
    if (label !== "Séries" || (!ex.useAdvancedSets && !ex.seriesDiff)) {
      delete ex[label];
    }
    (optionAliasesForSave[label] || []).forEach((alias) => {
      if (alias === "cadence" && active.has("Cadence (rpm)")) return;
      delete ex[alias];
    });
  });

  if (Array.isArray(ex.sets)) {
    ex.sets = ex.sets.map((set) => {
      const next = { ...(set || {}) };
      advancedSetOptions.forEach(({ label, fields }) => {
        if (active.has(label)) return;
        fields.forEach((field) => {
          delete next[field];
        });
      });
      return next;
    });
  }

  if (Array.isArray(ex.seriesDetails)) {
    ex.seriesDetails = ex.seriesDetails.map((detail) => {
      const next = { ...(detail || {}) };
      allOptions.forEach((label) => {
        if (active.has(label)) return;
        delete next[label];
        (optionAliasesForSave[label] || []).forEach((alias) => {
          if (alias === "cadence" && active.has("Cadence (rpm)")) return;
          delete next[alias];
        });
      });
      return next;
    });
  }

  return ex;
}

function serializeExerciseForSave(ex) {
  const out = structuredClone(ex || {});
  if (Array.isArray(out.optionsOrder)) out.optionsOrder = orderExerciseOptions(out.optionsOrder);

  if (out.useAdvancedSets) {
    const safe = ensureSetsLengthPure(out);
    out.sets = safe.sets || [];
    out["Séries"] = out.sets.length;

    out.seriesDiff = true;
    out.seriesDiffSource = "builder";
    out.seriesDetails = seriesDetailsFromSets(out.sets, out.optionsOrder);
  } else {
    delete out.seriesDiff;
    delete out.seriesDiffSource;
    delete out.seriesDetails;
    delete out.series_sets;
    delete out.series_differentes;
  }

  return pruneUncheckedOptionsForSave(out);
}

/* --------- CHAÎNES --------- */
function alphaIndex(n) {
  return String.fromCharCode(97 + (n % 26));
}

function groupLinked(list = []) {
  const groups = [];
  let i = 0;
  while (i < list.length) {
    const start = i;
    const items = [list[i]];
    while (i < list.length - 1 && list[i]?.linkNext) {
      i += 1;
      items.push(list[i]);
      if (!list[i]?.linkNext) break;
    }
    const end = start + items.length - 1;
    if (items.length > 1) groups.push({ type: "chain", start, end, items });
    else groups.push({ type: "single", start, end, items });
    i += 1;
  }
  return groups;
}



/* --------- normalize --------- */
function isTimedLike(ex) {
  const n = norm(ex?.nom || ex?.name || "");
  const t = norm(ex?.type_exercice || ex?.type || "");
  const cat = norm(ex?.categorie || ex?.category || "");
  const gm = norm(ex?.groupe_musculaire || ex?.groupeMusculaire || "");

  const timedKeywords = [
    "gainage",
    "planche",
    "plank",
    "hollow",
    "arch",
    "superman",
    "chaise",
    "wall sit",
    "isomet",
    "isométr",
    "static",
    "dead bug",
    "bird dog",
  ];
  if (timedKeywords.some((k) => n.includes(k))) return true;

  if (["cardio", "ergometre", "mobilisation articulaire", "stretching"].includes(t))
    return true;
  if (["cardio", "ergometre", "mobilisation articulaire", "stretching"].includes(cat))
    return true;

  if (
    gm.includes("abdo") &&
    (n.includes("gainage") || n.includes("planche") || n.includes("plank"))
  )
    return true;

  return false;
}

function detectType(ex) {
  if (!ex) return "musculation";
  if (
    ex.collection === "ergometre" ||
    ex.ergometre ||
    (ex.nom && /airbike|rameur|elliptique|vélo|ski|bike|ergomètre/i.test(ex.nom))
  )
    return "ergometre";

  if (isTimedLike(ex)) {
    const n = norm(ex.nom || "");
    if (n.includes("gainage") || n.includes("plank") || n.includes("planche"))
      return "gainage";
    if (
      n.includes("isomet") ||
      n.includes("isométr") ||
      n.includes("wall sit") ||
      n.includes("chaise")
    )
      return "isometrique";
    if (
      ex.type_exercice &&
      ["cardio", "stretching", "mobilisation articulaire"].includes(norm(ex.type_exercice))
    )
      return norm(ex.type_exercice);
    return "cardio";
  }

  if (ex.type_exercice === "stretching" || (ex.nom && /stretching/i.test(ex.nom)))
    return "stretching";

  if (ex.type_exercice)
    return ex.type_exercice === "musculation" ? "musculation" : ex.type_exercice;

  return "musculation";
}

function removeLegacyAutomaticHistoryLoads(ex = {}) {
  const next = structuredClone(ex || {});
  if (!next?.[HISTORY_LOAD_META_KEY]?.applied) return next;

  next["Charge (kg)"] = 0;
  ["charge", "poids", "weight", "load", "Charge"].forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(next, key)) next[key] = 0;
  });

  if (Array.isArray(next.sets)) {
    next.sets = next.sets.map((set) => ({ ...(set || {}), chargeKg: 0 }));
  }
  if (Array.isArray(next.seriesDetails)) {
    next.seriesDetails = next.seriesDetails.map((detail) => ({
      ...(detail || {}),
      "Charge (kg)": 0,
    }));
  }

  return next;
}

function normalizeExercise(ex) {
  const base = removeLegacyAutomaticHistoryLoads(migrateAliases(ex || {}));
  const type = detectType(base);
  const opts = defaultOptions[type] || ["Répétitions", "Séries", "Repos (min:sec)"];
  const stableId = base.id || base._id || uid();

  const filled = {};
  (opts || []).forEach((opt) => (filled[opt] = 0));

  const keepValue = (k) => {
    if (base?.[k] == null) return;

    if (k === "Durée (min:sec)") {
      const sec = coerceDurationSeconds(base[k], base);
      if (sec != null) filled[k] = sec;
      return;
    }
    if (k === "Repos (min:sec)") {
      const sec = toSeconds(base[k]);
      if (sec != null) filled[k] = Number(sec) || 0;
      return;
    }

    if (k === "Tempo") { filled[k] = base[k]; return; }
    const n = parseNumberish(base[k]);
    if (n != null) filled[k] = n;
  };

  (opts || []).forEach((k) => keepValue(k));

  const out = {
    ...structuredClone(base),
    id: stableId,
    tempsParRep: Number(base.tempsParRep) > 1.25 ? Number(base.tempsParRep) : 3,
    optionsOrder: orderExerciseOptions(Array.isArray(base.optionsOrder) ? base.optionsOrder : base.optionsEnabled ? EXERCISE_PARAMETER_LABELS.filter((_, i) => base.optionsEnabled[EXERCISE_PARAMETER_KEYS[i]]) : opts),
    notesEnabled: Boolean(base.notesEnabled) || false,
    notes: typeof base.notes === "string" ? base.notes : "",
    useAdvancedSets: Boolean(base.useAdvancedSets) || false,
    sets: Array.isArray(base.sets) ? structuredClone(base.sets) : [],
    linkNext: Boolean(base.linkNext) || false,
    ...filled,
  };

  const hasPlayerSeriesDiff = getSeriesDiffFlag(base);
  const playerDetails = getSeriesDetails(base);

  if (hasPlayerSeriesDiff && Array.isArray(playerDetails) && playerDetails.length) {
    out.useAdvancedSets = true;
    out.sets = setsFromSeriesDetails(playerDetails);
    out["Séries"] = out.sets.length;

    const d0 = playerDetails[0] || {};
    if ((out["Répétitions"] ?? 0) === 0 && d0["Répétitions"] != null)
      out["Répétitions"] = Number(d0["Répétitions"]) || 0;
    if ((out["Charge (kg)"] ?? 0) === 0 && d0["Charge (kg)"] != null)
      out["Charge (kg)"] = Number(d0["Charge (kg)"]) || 0;
    if ((out["Repos (min:sec)"] ?? 0) === 0 && d0["Repos (min:sec)"] != null)
      out["Repos (min:sec)"] = toSeconds(d0["Repos (min:sec)"]) || 0;

    if ((out["Durée (min:sec)"] ?? 0) === 0 && d0["Durée (min:sec)"] != null) {
      out["Durée (min:sec)"] = coerceDurationSeconds(d0["Durée (min:sec)"], out) || 0;
    }

    if ((out["Vitesse"] ?? 0) === 0 && d0["Vitesse"] != null)
      out["Vitesse"] = Number(d0["Vitesse"]) || 0;
    if ((out["Inclinaison (%)"] ?? 0) === 0 && d0["Inclinaison (%)"] != null)
      out["Inclinaison (%)"] = Number(d0["Inclinaison (%)"]) || 0;
  }

  return ensureSetsLengthPure(out);
}

function flattenFromSections(sess) {
  const out = [];
  ["echauffement", "corps", "bonus", "retourCalme", "exercices", "exercises"].forEach(
    (k) => {
      if (Array.isArray(sess?.[k])) out.push(...sess[k]);
    }
  );
  return out;
}

function ensureSessionShape(session, objectif) {
  const hasSections = ["echauffement", "corps", "bonus", "retourCalme"].some((k) =>
    Array.isArray(session?.[k])
  );
  if (hasSections && session?.useSections !== false) {
    const clone = structuredClone(session);
    ["echauffement", "corps", "bonus", "retourCalme"].forEach((k) => {
      clone[k] = (clone[k] || []).map((e) => normalizeExercise(migrateAliases(e), objectif));
    });
    return {
      name: clone.name || clone.nom || clone.title || "",
      useSections: true,
      echauffement: clone.echauffement || [],
      corps: clone.corps || [],
      bonus: clone.bonus || [],
      retourCalme: clone.retourCalme || [],
    };
  }
  const list = Array.isArray(session.exercises)
    ? session.exercises
    : Array.isArray(session.exercices)
    ? session.exercices
    : flattenFromSections(session);
  return {
    name: session.name || session.nom || session.title || "",
    useSections: true,
    echauffement: [],
    corps: (list || []).map((e) => normalizeExercise(migrateAliases(e), objectif)),
    bonus: [],
    retourCalme: [],
  };
}

function getTotalTime(sess) {
  return formatDuration(estimateSessionDurationSeconds(sess));
}

// Measure immediately before React changes the header. Comparing actual screen
// positions after the commit also accounts for native browser scroll anchoring.
class StableExerciseList extends React.Component {
  getSnapshotBeforeUpdate(previous) {
    const { listRef, section, headerState } = this.props;
    if (previous.section !== section || previous.headerState === headerState) return null;
    const list = listRef.current;
    const viewport = list?.closest("[data-builder-scroll-container]");
    if (!viewport || (viewport.contains(document.activeElement) && !list.contains(document.activeElement))) return null;
    const bounds = list.getBoundingClientRect();
    const frame = viewport.getBoundingClientRect();
    if (bounds.top >= frame.bottom || bounds.bottom <= frame.top) return null;
    return { viewport, top: bounds.top };
  }

  componentDidUpdate(_props, _state, snapshot) {
    if (!snapshot) return;
    const delta = this.props.listRef.current.getBoundingClientRect().top - snapshot.top;
    if (Math.abs(delta) >= 0.5) snapshot.viewport.scrollBy({ top: delta, behavior: "instant" });
  }

  render() {
    const { listRef, onPointerDownCapture, children } = this.props;
    return (
      <Box ref={listRef} data-tour="builder-exercises" onPointerDownCapture={onPointerDownCapture}>
        {children}
      </Box>
    );
  }
}

function useProgramDocRef(programIdState) {
  const { clientId, programId, id } = useParams();
  return useMemo(() => {
    if (clientId && programId) return doc(db, "clients", clientId, "programmes", programId);
    if (programIdState) return doc(db, "programmes", programIdState);
    if (id) return doc(db, "programmes", id);
    if (programId) return doc(db, "programmes", programId);
    return null;
  }, [clientId, id, programId, programIdState]);
}

function deepEqual(a, b) {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/* ---------- update helpers ---------- */
function updateExerciseAt(setSessions, sIdx, listKey, eIdx, updater) {
  setSessions((prev) => {
    const next = [...prev];
    const session = next[sIdx];
    if (!session) return prev;

    const key = session.useSections ? listKey : "exercises";
    const list = Array.isArray(session[key]) ? session[key] : [];
    if (!list[eIdx]) return prev;

    const updatedEx = { ...list[eIdx] };
    updater(updatedEx, list);

    const newList = [...list];
    newList[eIdx] = updatedEx;

    next[sIdx] = {
      ...session,
      [key]: newList,
    };

    return next;
  });
}

function updateSession(setSessions, sIdx, updater) {
  setSessions((prev) => {
    const next = [...prev];
    const s = { ...next[sIdx] };
    updater(s);
    next[sIdx] = s;
    return next;
  });
}

/* ===================== StepperInput ===================== */
function toDisplayString(n, precision = null) {
  if (n == null) return "";
  const num = Number(n);
  if (!Number.isFinite(num)) return "";
  if (typeof precision !== "number") return String(num).replace(".", ",");

  let s = num.toFixed(precision).replace(".", ",");
  s = s.replace(/(,\d*?)0+$/g, "$1");
  s = s.replace(/,$/, "");
  if (s === "-0") s = "0";
  return s;
}

function parseDisplayNumber(str) {
  const s = String(str ?? "").trim();
  if (!s) return 0;
  const normalized = s.replace(/\s+/g, "").replace(",", ".");
  const n = Number(normalized);
  if (!Number.isFinite(n)) return 0;
  return n;
}

const StepperInput = memo(function StepperInput({
  value,
  onChange,
  step = 1,
  precision = null,
  min = 0,
  max = null,
  disabled = false,
  bg,
  borderColor,
  w = "full",
  placeholder = "",
  emptyWhenZero = false,
  suggestedValue = null,
}) {
  const displayText = useCallback(
    (nextValue) =>
      emptyWhenZero && Number(nextValue || 0) === 0
        ? ""
        : toDisplayString(nextValue, precision),
    [emptyWhenZero, precision]
  );
  const [txt, setTxt] = useState(displayText(value));
  const [roll, setRoll] = useState(null);
  const stepperBtnBg = useColorModeValue("transparent", "transparent");
  const stepperBtnHoverBg = useColorModeValue("gray.100", "whiteAlpha.100");
  const stepperBtnBorder = useColorModeValue("gray.200", "whiteAlpha.200");
  const stepperBtnColor = useColorModeValue("gray.600", "gray.300");

  useEffect(() => {
    setTxt(displayText(value));
  }, [displayText, value]);

  const commit = useCallback(
    (nextTxt) => {
      let v = parseDisplayNumber(nextTxt);
      if (min != null) v = Math.max(min, v);
      if (max != null) v = Math.min(max, v);
      if (typeof precision === "number") {
        const p = 10 ** precision;
        v = Math.round(v * p) / p;
      }
      onChange(v);
    },
    [max, min, onChange, precision]
  );

  const wheel = useRef(null);
  const dial = useRef({ verticalOnly: true, onStart: () => setRoll(null) });
  React.useLayoutEffect(() => {
    dial.current.params = {
      value: Number(value) > 0 ? Number(value) : Number(suggestedValue) || 0,
      minimum: min ?? -Infinity,
      maximum: max,
      step,
      format: n => toDisplayString(n, precision),
      onChange: n => commit(String(n)),
    };
  });
  useEffect(() => {
    const controller = new AbortController();
    attachSwipe(wheel.current, dial.current, controller.signal);
    return () => controller.abort();
  }, []);

  const bump = useCallback(
    (dir) => {
      const currentValue = Number(value) || 0;
      const cur = currentValue > 0 ? currentValue : Number(suggestedValue) || 0;
      let v = cur + dir * step;
      if (min != null) v = Math.max(min, v);
      if (max != null) v = Math.min(max, v);
      if (typeof precision === "number") {
        const p = 10 ** precision;
        v = Math.round(v * p) / p;
      }
      if (v !== cur) dialTick();
      if (v !== cur && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const slots = [cur - dir * step, cur, v, v + dir * step].map((number, index) => {
          const n = Number(number.toFixed(8));
          if ((min != null && n < min) || (max != null && n > max)) return null;
          return { offset: index - 1, text: toDisplayString(n, precision) };
        });
        setRoll({ dir, slots, target: v });
      }
      onChange(v);
    },
    [max, min, onChange, precision, step, suggestedValue, value]
  );

  return (
    <HStack spacing={2} w={w}>
      <Box position="relative" minW={0} flex="1" className="builder-dial">
        <Input
          textAlign="center"
          h={{ base: "52px", md: "56px" }}
          px={{ base: 2, md: 4 }}
          onFocus={() => setRoll(null)}
          onKeyDown={event => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            bump(event.key === "ArrowUp" ? 1 : -1);
          }}
          value={txt}
          onChange={(e) => {
            e.stopPropagation();
            setRoll(null);
            setTxt(e.target.value);
            commit(e.target.value);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onBlur={() => setTxt(displayText(value))}
          bg={bg}
          borderColor={borderColor}
          isDisabled={disabled}
          inputMode="decimal"
          placeholder={placeholder}
          _placeholder={{ color: "green.500", opacity: 0.9, fontWeight: "600" }}
        />
        <span className="builder-swipe" aria-hidden="true"><span ref={wheel} /></span>
        {roll && (
          <span key={roll.dir + ":" + roll.target} className="builder-dial-wheel" aria-hidden="true">
            {roll.slots.map(slot => slot && (
              <span
                key={slot.offset}
                onAnimationEnd={slot.offset === 1 ? () => setRoll(null) : undefined}
                style={{ "--from": slot.offset * roll.dir, "--to": (slot.offset - 1) * roll.dir }}
              >{slot.text}</span>
            ))}
          </span>
        )}
      </Box>
      <Flex
        direction="column"
        gap={1}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        <IconButton
          size="sm"
          h={{ base: "26px", md: "28px" }}
          minW={{ base: "36px", md: "32px" }}
          aria-label={i18n.t("auto.ProgramBuilder.plus", "plus")}
          icon={<ChevronUpIcon />}
          onClick={() => bump(+1)}
          isDisabled={disabled}
          variant="ghost"
          bg={stepperBtnBg}
          color={stepperBtnColor}
          border="1px solid"
          borderColor={stepperBtnBorder}
          borderRadius="md"
          _hover={{ bg: stepperBtnHoverBg }}
          _active={{ bg: stepperBtnHoverBg }}
        />
        <IconButton
          size="sm"
          h={{ base: "26px", md: "28px" }}
          minW={{ base: "36px", md: "32px" }}
          aria-label={i18n.t("auto.ProgramBuilder.minus", "minus")}
          icon={<ChevronDownIcon />}
          onClick={() => bump(-1)}
          isDisabled={disabled}
          variant="ghost"
          bg={stepperBtnBg}
          color={stepperBtnColor}
          border="1px solid"
          borderColor={stepperBtnBorder}
          borderRadius="md"
          _hover={{ bg: stepperBtnHoverBg }}
          _active={{ bg: stepperBtnHoverBg }}
        />
      </Flex>
    </HStack>
  );
});

/* ===================== AUTO: Séance 1, Séance 2… ===================== */
const GENERIC_SESSION_NAMES = new Set(["seance", "séance", "sance", "session", "workout", ""]);

function normalizeTxt(s = "") {
  return String(s || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function isGenericSessionName(name) {
  const n = normalizeTxt(name);
  return GENERIC_SESSION_NAMES.has(n);
}

function applyAutoSessionNumbering(sessions = [], t) {
  return sessions.map((s, idx) => {
    const current = String(s?.name || "").trim();
    if (!isGenericSessionName(current)) return s;
    const label = t
      ? t("programBuilder.sessionN", "Séance {{n}}", { n: idx + 1 })
      : `Séance ${idx + 1}`;
    return { ...s, name: label };
  });
}

const EMPTY_EXERCISE_HISTORY = Object.freeze([]);

function BuilderExerciseHistoryPanel({ items = [], loading = false, textMute, t, language }) {
  const [open, setOpen] = useState(false);
  const [activeView, setActiveView] = useState("history");
  const panelBg = useColorModeValue("blue.50", "rgba(59,130,246,0.10)");
  const rowBg = useColorModeValue("white", "whiteAlpha.80");
  const border = useColorModeValue("blue.100", "whiteAlpha.200");
  const columns = useMemo(() => getBuilderHistoryColumns(items, t), [items, t]);
  const prItem = items.find((item) => item.rank === 1) || items[0] || null;
  const prSnapshot = prItem?.snapshot || null;
  const prRmRows = getRmEstimateRows(prSnapshot || {});
  const prBaseSet = getBestStrengthSet(prSnapshot || {})?.set || null;
  const prMainLine = prSnapshot ? getHistoryMainLine(prSnapshot, t) : "";
  const summary = loading
    ? t("common.loading", "Chargement...")
    : items.length === 0
      ? t("sessionPlayer.noExerciseHistory", "Aucun historique pour cet exercice.")
      : prMainLine
        ? t("sessionPlayer.trackingSummaryPr", "PR : {{value}}", { value: prMainLine })
        : t("sessionPlayer.historyCount", "{{count}} entrée(s)", { count: items.length });

  if (!loading && !items.length) return null;

  return (
    <Box
      mt={4}
      p={3}
      border="1px solid"
      borderColor={border}
      borderRadius="18px"
      bg={panelBg}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <HStack justify="space-between" gap={3} align="center">
        <VStack align="start" spacing={0} minW={0}>
          <HStack spacing={2}>
            <Text fontWeight="600" fontSize="sm">
              {t("sessionPlayer.exerciseTracking", "Suivi")}
            </Text>
            <Badge borderRadius="full" colorScheme={items.length ? "blue" : "gray"}>
              {items.length}
            </Badge>
          </HStack>
          <Text fontSize="xs" color={textMute} fontWeight="600" noOfLines={1}>
            {summary}
          </Text>
        </VStack>
        <IconButton
          size="sm"
          variant="ghost"
          borderRadius="full"
          aria-label={open
            ? t("programBuilder.history.close", "Fermer l'historique")
            : t("programBuilder.history.open", "Ouvrir l'historique")}
          icon={<ChevronDownIcon transform={open ? "rotate(180deg)" : "none"} transition="transform .18s ease" />}
          onClick={() => setOpen((value) => !value)}
        />
      </HStack>

      <Collapse in={open} animateOpacity unmountOnExit>
        {loading ? (
          <Text mt={3} fontSize="sm" color={textMute}>
            {t("common.loading", "Chargement...")}
          </Text>
        ) : (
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

            {activeView === "rm" ? (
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
                  <Box data-card-scroll="" overflowX="auto">
                    <Table size="sm" minW="320px" sx={{ "th, td": { fontSize: "xs", px: 3, py: 1.5 } }}>
                      <Thead>
                        <Tr>
                          <Th>{t("sessionPlayer.rmColumn", "RM")}</Th>
                          <Th>{t("sessionPlayer.percentOneRm", "% 1RM")}</Th>
                          <Th isNumeric>{t("sessionPlayer.load", "Charge")}</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {prRmRows.map((row) => (
                          <Tr key={row.reps} bg={row.reps === 1 ? rowBg : "transparent"}>
                            <Td fontWeight="600">{row.reps}RM</Td>
                            <Td>{formatHistoryNumber(row.percent, 1)}%</Td>
                            <Td isNumeric fontWeight="600">{formatHistoryNumber(row.chargeKg)} kg</Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                </Box>
              ) : (
                <Text fontSize="sm" color={textMute}>
                  {t("sessionPlayer.noRmEstimate", "Aucune estimation RM disponible pour ce PR.")}
                </Text>
              )
            ) : (
              <VStack align="stretch" spacing={2} mt={3}>
                {items.slice(0, 5).map((item) => {
                  const sets = Array.isArray(item?.snapshot?.sets) ? item.snapshot.sets : [];
                  const mainLine = getHistoryMainLine(item.snapshot, t);
                  return (
                    <Box key={item.id} bg={rowBg} border="1px solid" borderColor={border} borderRadius="14px" overflow="hidden">
                      <HStack justify="space-between" gap={3} px={3} py={2}>
                        <VStack align="start" spacing={0} minW={0}>
                          <HStack spacing={2} minW={0}>
                            <Text fontSize="sm" fontWeight="600" noOfLines={1}>
                              {mainLine || item.sessionTitle || t("form.session", "Séance")}
                            </Text>
                            {item.rank === 1 && (
                              <Badge colorScheme="green" borderRadius="full">
                                {t("sessionPlayer.personalRecordShort", "PR")}
                              </Badge>
                            )}
                          </HStack>
                          <Text fontSize="xs" color={textMute} fontWeight="600" noOfLines={1}>
                            {item.sessionTitle || t("form.session", "Séance")}
                          </Text>
                        </VStack>
                        <Text fontSize="xs" color={textMute} fontWeight="600" flexShrink={0}>
                          {formatHistoryDate(item.date, language)}
                        </Text>
                      </HStack>

                      {sets.length > 0 && columns.length > 0 && (
                        <Box data-card-scroll="" overflowX="auto">
                          <Table size="sm" minW="360px" sx={{ "th, td": { fontSize: "xs", px: 2, py: 1.5 } }}>
                            <Thead>
                              <Tr>
                                <Th>#</Th>
                                {columns.map((column) => (
                                  <Th key={column.key}>{column.label}</Th>
                                ))}
                              </Tr>
                            </Thead>
                            <Tbody>
                              {sets.slice(0, 6).map((set, setIdx) => (
                                <Tr key={`${item.id}-${set.setIndex || setIdx}`}>
                                  <Td fontWeight="600">{set.setIndex || "-"}</Td>
                                  {columns.map((column) => (
                                    <Td key={column.key}>{column.render(set)}</Td>
                                  ))}
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      )}
                      {item?.snapshot?.legacyDetailsUnavailable && (
                        <Text px={3} pb={2.5} fontSize="xs" color={textMute} fontWeight="600">
                          {t(
                            "sessionPlayer.legacyHistoryDetailsUnavailable",
                            "Séance effectuée. Les charges et répétitions n’étaient pas encore enregistrées par l’ancienne version du player."
                          )}
                        </Text>
                      )}
                    </Box>
                  );
                })}
              </VStack>
            )}
          </>
        )}
      </Collapse>
    </Box>
  );
}

/* ===================== ExerciseCardRow ===================== */
const ExerciseCardRow = memo(
  function ExerciseCardRow({
    ex,
    index,
    displayLabel,
    sectionEnabled,
    sectionDefs,
    isCoach,
    weightUnit,
    speedUnit,
    distanceUnit,
    cardBg,
    border,
    subBg,
    textMute,
    onMoveTo,
    onReplaceToggle,
    replaceIndex,
    onDelete,
    onDuplicate,
    onToggleExpand,
    expanded,
    onOptionsToggle,
    onGlobalChange,
    onChangeNotes,
    onToggleAdvanced,
    onFillFromGlobals,
    onAddSet,
    onRemoveLastSet,
    onDeleteSet,
    onSetChange,
    weightStep,
    speedStep,
    currentSection,
    t,
    hasNext,
    onToggleLinkNext,
    dragHandleProps,
    historyItems,
    historyLoading,
    showClientHistory,
    historyLanguage,
  }) {
    const displayWeight =
      weightUnit === "kg"
        ? Number(ex["Charge (kg)"]) || 0
        : round(kgToLb(ex["Charge (kg)"]), 2);

    const displaySpeed =
      speedUnit === "kmh"
        ? Number(ex["Vitesse"]) || 0
        : round(kmhToMph(ex["Vitesse"]), 2);

    const displayDistance =
      distanceUnit === "m"
        ? Number(ex["Distance"]) || 0
        : mToMi(ex["Distance"]);

    const [noteOpen, setNoteOpen] = useState(false);
    const notesVisible = noteOpen || Boolean(ex.notesEnabled && ex.notes);
    const safeEx = useMemo(() => ensureSetsLengthPure(ex), [ex]);
    const activeOptions = orderExerciseOptions(ex.optionsOrder || []);
    const activeOptionCount = activeOptions.length;
    const optionChipBg = useColorModeValue("whiteAlpha.900", "whiteAlpha.100");
    const optionChipActiveBg = useColorModeValue("blue.50", "blue.900");
    const optionChipActiveBorder = useColorModeValue("blue.300", "blue.500");
    const optionChipHoverBg = useColorModeValue("gray.50", "whiteAlpha.200");
    const dragChipBg = useColorModeValue("white", "whiteAlpha.100");
    const dragChipActiveBg = useColorModeValue("green.50", "green.900");
    const dragChipActiveBorder = useColorModeValue("green.200", "green.600");

    return (
      <Box
        position="relative"
        className="builder-exercise-card"
        bg={cardBg}
        p={{ base: 3, md: 5 }}
        borderRadius="22px"
        boxShadow="sm"
        w="full"
        minW={0}
        border="1px solid"
        borderColor={border}
        overflow="visible"
      >
        <Box
          {...dragHandleProps}
          className="builder-card-handle"
          aria-label={`${t("programBuilder.exercise.label", "Exercice")} ${displayLabel} · ${ex.nom}`}
          position="absolute"
          inset={0}
          borderRadius="inherit"
          _focusVisible={{ boxShadow: "outline" }}
          cursor="grab"
          userSelect="none"
          _active={{ cursor: "grabbing" }}
        />
        <Flex
          w="100%"
          align="center"
          justify="space-between"
          gap={3}
          flexWrap="wrap"
        >
          <Flex flex="1 1 210px" minW={0} align="center" gap={2}>
            <VStack align="start" spacing={0.5} minW={0}>
              <Text
                fontSize="xs"
                letterSpacing="0.14em"
                textTransform="uppercase"
                color={textMute}
                fontWeight="semibold"
              >
                {t("programBuilder.exercise.label", "Exercice")} {displayLabel}
              </Text>
              <Text data-motion-title="" fontSize="lg" fontWeight="600" overflowWrap="anywhere" lineHeight="short">
                {ex.nom}
              </Text>
              {ex.cycleVariation?.proposed && <Badge colorScheme="blue">{({ fr: 'Nouvel exercice', en: 'New exercise', es: 'Nuevo ejercicio', it: 'Nuovo esercizio', de: 'Neue Übung', ru: 'Новое упражнение', ar: 'تمرين جديد' })[(i18n.resolvedLanguage || i18n.language || 'fr').split('-')[0]] || 'New exercise'}</Badge>}
            </VStack>
          </Flex>

          <Flex maxW="100%" marginInlineStart="auto" align="center" gap={1} flexWrap="wrap" justify="flex-end">
            {isCoach && <>
              <Tooltip label={t(ex.linkNext ? "programBuilder.linkNext.unlink" : "programBuilder.linkNext.tip")} hasArrow>
                <IconButton icon={<FiLink />} size="sm" minW="44px" minH="44px"
                  variant={ex.linkNext ? "solid" : "ghost"} colorScheme={ex.linkNext ? "blue" : "gray"}
                  aria-label={t(ex.linkNext ? "programBuilder.linkNext.unlink" : "programBuilder.linkNext.tip")}
                  aria-pressed={!!ex.linkNext} isDisabled={!hasNext}
                  onClick={() => onToggleLinkNext(index, !ex.linkNext)} />
              </Tooltip>
              {sectionEnabled && <Menu isLazy>
                <Tooltip label={t("programBuilder.actions.moveTo")} hasArrow>
                  <MenuButton as={IconButton} icon={<FiCornerUpRight />} size="sm" minW="44px" minH="44px"
                    variant="ghost" aria-label={t("programBuilder.actions.moveTo")} />
                </Tooltip>
                <Portal><MenuList className="builder-popup">
                  {sectionDefs.filter(({ key }) => key !== currentSection).map(({ key, labelKey }) => (
                    <MenuItem key={key} minH="44px" onClick={() => onMoveTo(currentSection, key, index)}>{t(labelKey)}</MenuItem>
                  ))}
                </MenuList></Portal>
              </Menu>}
              <Tooltip label={t("programBuilder.aria.replaceThis")} hasArrow>
                <IconButton icon={<MdSyncAlt />} size="sm" minW="44px" minH="44px"
                  variant={replaceIndex === index ? "outline" : "ghost"}
                  aria-label={t("programBuilder.aria.replaceThis")} onClick={() => onReplaceToggle(index)} />
              </Tooltip>
              <Tooltip label={t("programBuilder.aria.duplicateExercise")} hasArrow>
                <IconButton icon={<MdContentCopy />} size="sm" minW="44px" minH="44px" variant="ghost"
                  aria-label={t("programBuilder.aria.duplicateExercise")} onClick={() => onDuplicate(index)} />
              </Tooltip>
            </>}
            <Tooltip label={t("programBuilder.aria.options")} hasArrow>
              <IconButton icon={<FiMoreVertical />} size="sm" minW="44px" minH="44px"
                variant={expanded ? "solid" : "ghost"} colorScheme={expanded ? "blue" : "gray"}
                aria-label={t("programBuilder.aria.options")} aria-expanded={expanded}
                onClick={() => onToggleExpand(index)} />
            </Tooltip>
            {isCoach && <Tooltip label={t("programBuilder.aria.deleteExercise")} hasArrow>
              <IconButton icon={<MdDelete />} size="sm" minW="44px" minH="44px" variant="ghost" colorScheme="red"
                aria-label={t("programBuilder.aria.deleteExercise")} onClick={() => onDelete(index)} />
            </Tooltip>}
          </Flex>
        </Flex>

        <Collapse in={expanded} animateOpacity unmountOnExit>
          <Box
            mt={4}
            bg={subBg}
            p={{ base: 2.5, md: 3 }}
            borderRadius="18px"
            border="1px solid"
            borderColor={border}
          >
            <Flex
              align="center"
              justify="space-between"
              gap={3}
              wrap="wrap"
              mb={2}
            >
              <HStack spacing={3} minW={0}>
                <Flex
                  w="28px"
                  h="28px"
                  borderRadius="9px"
                  align="center"
                  justify="center"
                  bg={dragChipBg}
                  border="1px solid"
                  borderColor={border}
                  color={textMute}
                  flexShrink={0}
                >
                  <MdSettings size={18} />
                </Flex>
                <Text fontWeight="600" fontSize="sm" lineHeight="1.1">
                  {t("programBuilder.options.title", "Options")}
                </Text>
              </HStack>

              <Badge
                borderRadius="full"
                px={2.5}
                py="4px"
                bg={dragChipActiveBg}
                color="green.700"
                border="1px solid"
                borderColor={dragChipActiveBorder}
                fontWeight="600"
              >
                {activeOptionCount}/{allOptions.length}
              </Badge>
            </Flex>

            <Box display="grid" gridTemplateColumns="repeat(auto-fit, minmax(min(100%, 120px), 1fr))" gap={2} mb={4}>
              {allOptions.map((opt) => {
                const checked = activeOptions.includes(opt);
                return (
                  <Checkbox
                    key={opt}
                    isChecked={checked}
                    isDisabled={!isCoach}
                    onChange={() => onOptionsToggle(index, opt)}
                    px={2}
                    py={1}
                    minH="44px"
                    borderRadius="10px"
                    bg={checked ? optionChipActiveBg : optionChipBg}
                    border="1px solid"
                    borderColor={checked ? optionChipActiveBorder : border}
                    boxShadow={checked ? "0 4px 10px rgba(49, 130, 206, 0.08)" : "none"}
                    transition="all .15s ease"
                    _hover={{ bg: checked ? optionChipActiveBg : optionChipHoverBg }}
                    sx={{
                      ".chakra-checkbox__control": {
                        borderRadius: "5px",
                        w: "14px",
                        h: "14px",
                      },
                      ".chakra-checkbox__label": {
                        marginInlineStart: "6px",
                      },
                    }}
                  >
                    <Text fontSize="sm" fontWeight={checked ? "600" : "500"} overflowWrap="anywhere">
                      {exerciseParameterLabel(opt, historyLanguage)}
                    </Text>
                  </Checkbox>
                );
              })}
            </Box>

            {showClientHistory && (
              <BuilderExerciseHistoryPanel
                items={historyItems}
                loading={historyLoading}
                textMute={textMute}
                t={t}
                language={historyLanguage}
              />
            )}
          </Box>
        </Collapse>

        <Flex wrap="wrap" gap={{ base: 3, md: 6 }} mt={{ base: 3, md: 4 }} w="100%" minW={0}>
          {orderExerciseOptions(ex.optionsOrder || []).map((opt, oIdx) => {
            const isRestOrDur = ["Repos (min:sec)", "Durée (min:sec)"].includes(opt);
            const isWeight = opt === "Charge (kg)";
            const isSpeed = opt === "Vitesse";
            const isDistance = opt === "Distance";

            const label = isWeight
              ? weightUnit === "kg"
                ? t("programBuilder.labels.weightKg", "Charge (kg)")
                : t("programBuilder.labels.weightLbs", "Weight (lbs)")
              : isSpeed
              ? speedUnit === "kmh"
                ? t("programBuilder.labels.speedKmh", "Vitesse (km/h)")
                : t("programBuilder.labels.speedMph", "Speed (mph)")
              : isDistance
              ? distanceUnit === "m"
                ? t("programBuilder.labels.distanceM", "Distance (m)")
                : t("programBuilder.labels.distanceMi", "Distance (miles)")
              : exerciseParameterLabel(opt, historyLanguage);

            let value = ex[opt] ?? 0;
            if (isWeight) value = displayWeight;
            if (isSpeed) value = displaySpeed;
            if (isDistance) value = displayDistance;
            const historyLoadSuggestion =
              isWeight && showClientHistory && Number(ex["Charge (kg)"] || 0) <= 0
                ? (ex.cyclePrescription?.suggestedKg > 0 && ex.cyclePrescription.targetReps === Number(ex["Répétitions"]) ? { chargeKg: ex.cyclePrescription.suggestedKg } : suggestHistoryLoadForReps(historyItems, ex["Répétitions"]))
                : null;
            const suggestedDisplayWeight = historyLoadSuggestion
              ? weightUnit === "kg"
                ? historyLoadSuggestion.chargeKg
                : kgToLb(historyLoadSuggestion.chargeKg)
              : null;

            return (
              <Box key={`${opt}-${oIdx}`} minW={0}
                flex={opt === "Tempo" ? "1 1 200px" : { base: "1 1 144px", md: "1 1 180px" }}>
                <Text fontSize="sm" color={textMute} mb={1}>
                  {label}
                </Text>

                {opt === 'Tempo' ? (
                  <TempoInput value={ex[opt]} disabled={!isCoach} language={historyLanguage} bg={cardBg} borderColor={border}
                    onChange={value => onGlobalChange(index, opt, false, false, value)} />
                ) : opt === 'Allure' ? (
                  <Input value={ex[opt] ?? ''} inputMode="text" aria-label={label}
                    onChange={(event) => onGlobalChange(index, opt, false, false, event.target.value)}
                    isReadOnly={!isCoach} bg={cardBg} borderColor={border} />
                ) : isRestOrDur ? (
                  <StepperInput
                    value={Number(ex[opt] ?? 0)}
                    onChange={(val) => onGlobalChange(index, opt, false, false, val)}
                    step={15}
                    precision={0}
                    min={0}
                    disabled={!isCoach}
                    bg={cardBg}
                    borderColor={border}
                  />
                ) : isWeight ? (
                  <StepperInput
                    value={Number(value ?? 0)}
                    onChange={(val) => onGlobalChange(index, opt, true, false, val)}
                    step={weightStep}
                    precision={2}
                    min={0}
                    disabled={!isCoach}
                    bg={cardBg}
                    borderColor={border}
                    emptyWhenZero={Boolean(historyLoadSuggestion)}
                    suggestedValue={suggestedDisplayWeight}
                    placeholder={
                      historyLoadSuggestion
                        ? `${formatHistoryNumber(suggestedDisplayWeight)} (${t(
                            "programBuilder.historyLoad.placeholderSuffix",
                            "suggéré RM"
                          )})`
                        : ""
                    }
                  />
                ) : isSpeed ? (
                  <StepperInput
                    value={Number(value ?? 0)}
                    onChange={(val) => onGlobalChange(index, opt, false, true, val)}
                    step={speedStep}
                    precision={2}
                    min={0}
                    disabled={!isCoach}
                    bg={cardBg}
                    borderColor={border}
                  />
                ) : isDistance ? (
                  <StepperInput
                    value={Number(value ?? 0)}
                    onChange={(raw) => {
                      const meters =
                        distanceUnit === "m" ? Number(raw || 0) : miToM(Number(raw || 0));
                      onGlobalChange(index, opt, false, false, meters);
                    }}
                    step={distanceUnit === "m" ? 10 : 0.01}
                    precision={distanceUnit === "m" ? 0 : 3}
                    min={0}
                    disabled={!isCoach}
                    bg={cardBg}
                    borderColor={border}
                  />
                ) : (
                  <StepperInput
                    value={Number(ex[opt] ?? 0)}
                    onChange={(val) => onGlobalChange(index, opt, false, false, val)}
                    step={1}
                    precision={0}
                    min={0}
                    disabled={!isCoach}
                    bg={cardBg}
                    borderColor={border}
                  />
                )}

                {isRestOrDur && <Text fontSize="xs" mt={1}>{formatMinSec(ex[opt] ?? 0)}</Text>}
              </Box>
            );
          })}
        </Flex>

        <Box mt={4}>
          <Flex align="center" justify="space-between" gap={2} wrap="wrap" mb={3}>
            <Button variant="ghost" size="sm" minH="44px" leftIcon={<EditIcon />}
              isDisabled={!isCoach} aria-expanded={notesVisible}
              onClick={() => setNoteOpen(open => !open)}>
              {notesVisible ? t("programBuilder.notes.title", "Notes") : t("programBuilder.notes.add")}
            </Button>
            <HStack minH="44px" spacing={3}>
              <Text as="label" htmlFor={`different-sets-${ex.id}`} fontSize="sm" fontWeight="semibold">
                {t("programBuilder.advancedSets.title", "Séries différentes")}
              </Text>
              <Switch id={`different-sets-${ex.id}`} isDisabled={!isCoach}
                isChecked={!!ex.useAdvancedSets}
                onChange={(e) => onToggleAdvanced(index, e.target.checked)} />
            </HStack>
          </Flex>
          <Collapse in={notesVisible} unmountOnExit>
            <Textarea mb={4} minH="96px" autoFocus={noteOpen} isReadOnly={!isCoach}
              aria-label={t("programBuilder.notes.title", "Notes")}
              placeholder={t("programBuilder.notes.placeholder")}
              value={ex.notes || ""} onChange={(e) => onChangeNotes(index, e.target.value)}
              bg={cardBg} borderColor={border}
              onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} />
          </Collapse>
          <Box>
            <Collapse in={!!ex.useAdvancedSets} unmountOnExit>
              <HStack mb={3} spacing={3} wrap="wrap">
                <Button size="sm" onClick={() => onFillFromGlobals(index)}>
                  {t(
                    "programBuilder.advancedSets.fillFromGlobals",
                    "Remplir depuis les valeurs globales"
                  )}
                </Button>

                <Button size="sm" onClick={() => onAddSet(index)}>
                  {t("programBuilder.advancedSets.addSet", "+ Ajouter un set")}
                </Button>

                <Button size="sm" variant="outline" onClick={() => onRemoveLastSet(index)}>
                  {t("programBuilder.advancedSets.removeLast", "– Retirer le dernier set")}
                </Button>
              </HStack>

              <Box data-card-scroll="" overflowX="auto" w="100%" maxW="100%">
                <Table size="sm" variant="simple" minW="560px">
                  <Thead>
                    <Tr>
                      <Th>{t("programBuilder.sets.set", "Set")}</Th>
                      {orderExerciseOptions(ex.optionsOrder || [])
                        .filter((o) => advancedSetOptions.some(({ label }) => label === o))
                        .map((opt, idx) => (
                          <Th key={`head-${opt}-${idx}`}>
                            {opt === "Charge (kg)"
                              ? weightUnit === "kg"
                                ? t("programBuilder.labels.weightKg", "Charge (kg)")
                                : t("programBuilder.labels.weightLbs", "Weight (lbs)")
                              : opt === "Vitesse"
                              ? speedUnit === "kmh"
                                ? t("programBuilder.labels.speedKmh", "Vitesse (km/h)")
                                : t("programBuilder.labels.speedMph", "Speed (mph)")
                              : exerciseParameterLabel(opt, historyLanguage)}
                          </Th>
                        ))}
                      <Th></Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {(safeEx.sets || []).map((s, i) => {
                      const dispKg =
                        weightUnit === "kg"
                          ? Number(s.chargeKg) || 0
                          : round(kgToLb(s.chargeKg || 0), 2);
                      const dispV =
                        speedUnit === "kmh"
                          ? Number(s.speedKmh) || 0
                          : round(kmhToMph(s.speedKmh || 0), 2);
                      const setLoadSuggestion =
                        showClientHistory && Number(s.chargeKg || 0) <= 0
                          ? suggestHistoryLoadForReps(
                              historyItems,
                              Number(s.reps) || Number(ex["Répétitions"]) || 0
                            )
                          : null;

                      return (
                        <Tr key={s._id}>
                          <Td>#{i + 1}</Td>

                          {orderExerciseOptions(ex.optionsOrder || [])
                            .filter((o) => advancedSetOptions.some(({ label }) => label === o))
                            .map((opt, cIdx) => {
                              if (opt === "Répétitions") {
                                return (
                                  <Td key={`reps-${s._id}-${cIdx}`}>
                                    <StepperInput
                                      value={Number(s.reps ?? 0)}
                                      onChange={(val) =>
                                        onSetChange(index, i, "reps", Number(val) || 0)
                                      }
                                      step={1}
                                      precision={0}
                                      min={0}
                                      disabled={!isCoach}
                                      bg={cardBg}
                                      borderColor={border}
                                    />
                                  </Td>
                                );
                              }
                              if (opt === "Charge (kg)") {
                                return (
                                  <Td key={`kg-${s._id}-${cIdx}`}>
                                    <VStack align="stretch" spacing={1}>
                                      <StepperInput
                                        value={Number(dispKg ?? 0)}
                                        onChange={(val) =>
                                          onSetChange(
                                            index,
                                            i,
                                            "chargeKg",
                                            weightUnit === "kg"
                                              ? Number(val) || 0
                                              : lbToKg(Number(val) || 0)
                                          )
                                        }
                                        step={weightStep}
                                        precision={2}
                                        min={0}
                                        disabled={!isCoach}
                                        bg={cardBg}
                                        borderColor={border}
                                        emptyWhenZero={Boolean(setLoadSuggestion)}
                                        suggestedValue={
                                          setLoadSuggestion
                                            ? weightUnit === "kg"
                                              ? setLoadSuggestion.chargeKg
                                              : kgToLb(setLoadSuggestion.chargeKg)
                                            : null
                                        }
                                        placeholder={
                                          setLoadSuggestion
                                            ? `${formatHistoryNumber(
                                                weightUnit === "kg"
                                                  ? setLoadSuggestion.chargeKg
                                                  : kgToLb(setLoadSuggestion.chargeKg)
                                              )} (${t(
                                                "programBuilder.historyLoad.placeholderSuffix",
                                                "suggéré RM"
                                              )})`
                                            : ""
                                        }
                                      />
                                    </VStack>
                                  </Td>
                                );
                              }
                              if (opt === "Repos (min:sec)") {
                                return (
                                  <Td key={`rest-${s._id}-${cIdx}`}>
                                    <StepperInput
                                      value={Number(s.restSec ?? 0)}
                                      onChange={(val) =>
                                        onSetChange(index, i, "restSec", Number(val) || 0)
                                      }
                                      step={15}
                                      precision={0}
                                      min={0}
                                      disabled={!isCoach}
                                      bg={cardBg}
                                      borderColor={border}
                                    />
                                  </Td>
                                );
                              }
                              if (opt === "Durée (min:sec)") {
                                return (
                                  <Td key={`dur-${s._id}-${cIdx}`}>
                                    <StepperInput
                                      value={Number(s.durationSec ?? 0)}
                                      onChange={(val) =>
                                        onSetChange(
                                          index,
                                          i,
                                          "durationSec",
                                          Number(val) || 0
                                        )
                                      }
                                      step={15}
                                      precision={0}
                                      min={0}
                                      disabled={!isCoach}
                                      bg={cardBg}
                                      borderColor={border}
                                    />
                                  </Td>
                                );
                              }
                              if (opt === "Vitesse") {
                                return (
                                  <Td key={`spd-${s._id}-${cIdx}`}>
                                    <StepperInput
                                      value={Number(dispV ?? 0)}
                                      onChange={(val) =>
                                        onSetChange(
                                          index,
                                          i,
                                          "speedKmh",
                                          speedUnit === "kmh"
                                            ? Number(val) || 0
                                            : mphToKmh(Number(val) || 0)
                                        )
                                      }
                                      step={0.1}
                                      precision={2}
                                      min={0}
                                      disabled={!isCoach}
                                      bg={cardBg}
                                      borderColor={border}
                                    />
                                  </Td>
                                );
                              }
                              if (opt === "Inclinaison (%)") {
                                return (
                                  <Td key={`incline-${s._id}-${cIdx}`}>
                                    <StepperInput
                                      value={Number(s.inclinePct ?? 0)}
                                      onChange={(val) =>
                                        onSetChange(index, i, "inclinePct", Number(val) || 0)
                                      }
                                      step={1}
                                      precision={0}
                                      min={0}
                                      disabled={!isCoach}
                                      bg={cardBg}
                                      borderColor={border}
                                    />
                                  </Td>
                                );
                              }
                              if (opt === 'Tempo') {
                                return <Td key={`tempo-${s._id}-${cIdx}`} minW="240px">
                                  <TempoInput value={s.tempo} disabled={!isCoach} language={historyLanguage} bg={cardBg} borderColor={border}
                                    onChange={value => onSetChange(index, i, 'tempo', value)} />
                                </Td>;
                              }
                              if (CARDIO_SET_FIELDS[opt]) {
                                const field = CARDIO_SET_FIELDS[opt];
                                return <Td key={`${field}-${s._id}-${cIdx}`}>
                                  {opt === 'Allure' ? <Input value={s[field] ?? ''} inputMode="text"
                                    aria-label={exerciseParameterLabel(opt, historyLanguage)} isReadOnly={!isCoach}
                                    onChange={(event) => onSetChange(index, i, field, event.target.value)} /> :
                                    <StepperInput value={Number(s[field] ?? 0)} step={1} precision={0} min={0}
                                      disabled={!isCoach} bg={cardBg} borderColor={border}
                                      onChange={(value) => onSetChange(index, i, field, Number(value) || 0)} />}
                                </Td>;
                              }
                              return <Td key={`noop-${s._id}-${cIdx}`} />;
                            })}

                          <Td isNumeric>
                            <IconButton
                              aria-label={t("programBuilder.aria.deleteSet", "Supprimer set")}
                              icon={<MdDelete />}
                              size="sm"
                              colorScheme="red"
                              onClick={() => onDeleteSet(index, i)}
                            />
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </Box>
            </Collapse>
          </Box>
        </Box>
      </Box>
    );
  },
  (prev, next) => {
    return (
      prev.ex === next.ex &&
      prev.onDuplicate === next.onDuplicate &&
      prev.cardBg === next.cardBg &&
      prev.border === next.border &&
      prev.subBg === next.subBg &&
      prev.textMute === next.textMute &&
      prev.hoverRow === next.hoverRow &&
      prev.strongShadow === next.strongShadow &&
      prev.t === next.t &&
      prev.index === next.index &&
      prev.expanded === next.expanded &&
      (prev.replaceIndex === prev.index) === (next.replaceIndex === next.index) &&
      prev.weightUnit === next.weightUnit &&
      prev.speedUnit === next.speedUnit &&
      prev.distanceUnit === next.distanceUnit &&
      prev.sectionEnabled === next.sectionEnabled &&
      prev.currentSection === next.currentSection &&
      prev.displayLabel === next.displayLabel &&
      prev.hasNext === next.hasNext &&
      prev.showClientHistory === next.showClientHistory &&
      prev.historyLoading === next.historyLoading &&
      prev.historyItems === next.historyItems
    );
  }
);

/* ===================== Component ===================== */

export default function ProgramBuilder({
  bankSource,
  selectedExercises = [],
  setSelectedExercises = () => {},
  replaceIndex,
  setReplaceIndex,
}) {
  const { t } = useTranslation();

  const theme = useAppTheme();
  const pageBg = theme.pageBg;
  const cardBg = theme.surfaceBg;
  const subBg = theme.surfaceSoft;
  const border = theme.borderColor;
  const textMute = theme.mutedText;
  const hoverRow = useColorModeValue("rgba(15,23,42,0.05)", "rgba(255,255,255,0.07)");

  const softShadow = useColorModeValue(
    "0 18px 45px rgba(15, 23, 42, 0.08)",
    "0 22px 55px rgba(2, 6, 23, 0.38)"
  );
  const strongShadow = useColorModeValue(
    "0 20px 48px rgba(15, 23, 42, 0.12)",
    "0 24px 60px rgba(2, 6, 23, 0.48)"
  );

  const sessionEditBg = useColorModeValue("white", "gray.800");
  const sessionEditColor = useColorModeValue("gray.900", "white");
  const sessionEditBorder = useColorModeValue("blue.300", "blue.200");
  const sessionEditPlaceholder = useColorModeValue("gray.500", "gray.400");

  const toast = useToast();
  const awaitSaved = useCallback((request) => awaitWriteConfirmation(request, () => {
    toast({ description: t("builderSavePending"), status: "info", duration: 8000, position: "bottom" });
  }), [toast, t]);
  const syncSavedProgram = useCallback(async (id) => {
    try {
      return await syncAssignedPrograms(id);
    } catch (error) {
      console.warn("[program-builder] saved, assignment sync unconfirmed", error);
      toast({ description: t("builderSyncPending"), status: "warning", duration: 8000, position: "bottom" });
      return { syncedAssignments: 0, pending: true };
    }
  }, [toast, t]);
  const { programId: routeId, clientId } = useParams();
  const navigate = useNavigate();
  const isAssignedClientProgram = Boolean(clientId);
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const adminCreatedBy = searchParams.get("adminCreatedBy") || "";
  const adminCoachId = searchParams.get("adminCoachId") || "";
  const { user, effectiveRole } = useAuth();
  const isAdminCoachMode = user?.role === "admin" && !!adminCoachId;
  const HOME_PATH = isAdminCoachMode
    ? `/coach-dashboard?adminCoachId=${encodeURIComponent(adminCoachId)}`
    : "/coach-dashboard";
  const returnToAfterSave =
    typeof location.state?.returnTo === "string" && location.state.returnTo
      ? location.state.returnTo
      : "";
  const isNewRoute = routeId === "new";
  const [programId, setProgramId] = useState(isNewRoute ? null : routeId);
  const isCoach = user?.role === "coach" || user?.role === "admin";
  const createdByForSave =
    user?.role === "admin" && adminCreatedBy === "BYL"
      ? "BYL"
      : isAdminCoachMode
      ? adminCoachId
      : user?.uid || "unknown";
  const authenticatedCoachName = [user?.firstName || user?.prenom, user?.lastName || user?.nom]
    .filter(Boolean)
    .join(" ")
    .trim() || user?.displayName || user?.fullName || "";
  const createdByNameForSave =
    user?.role === "admin" && adminCreatedBy === "BYL"
      ? "BYL"
      : isAdminCoachMode
      ? adminCoachId
      : authenticatedCoachName || user?.email || user?.uid || "unknown";
  const programDocRef = useProgramDocRef(programId);
  const [, startTransition] = useTransition();

  const draftScope = `program-builder:${user?.uid || 'anonymous'}:${adminCoachId || ''}:new:`;
  const draftKey = field => isNewRoute && !programId ? draftScope + field : null;
  const reduceSettingsMotion = usePrefersReducedMotion();
  const [programSettingsOpen, setProgramSettingsOpen] = useState(false);
  const [programName, setProgramName] = useSessionDraft(draftKey('name'), "");
  const [preparedClientId, setPreparedClientId] = useState(null);
  const [validatingCycle, setValidatingCycle] = useState(false);
  const [preparedAlreadyValidated, setPreparedAlreadyValidated] = useState(false);
  const cycleValidationOperation = useRef(null);
  const loadedTemplateRevision = useRef(0);
  const loadedProgramFingerprint = useRef(null);
  const validationText = cycleValidationLabels[(i18n.resolvedLanguage || i18n.language || 'fr').split('-')[0]] || cycleValidationLabels.fr;
  const historyClientId = clientId || preparedClientId;
  const [programmeGoal, setProgrammeGoal] = useSessionDraft(draftKey("programmeGoal"), "");
  const [objectifUI, setObjectifUI] = useSessionDraft(draftKey("objectifUI"), "");
  const [programActiveWeeks, setProgramActiveWeeks] = useSessionDraft(draftKey("programActiveWeeks"), 4);
  const [programActiveWeeksInput, setProgramActiveWeeksInput] = useSessionDraft(draftKey("programActiveWeeksInput"), "4");
  const [activeWeeksDirty, setActiveWeeksDirty] = useState(false);
  const [activeWeeksSaving, setActiveWeeksSaving] = useState(false);
  const [progressionStrategy, setProgressionStrategy] = useSessionDraft(draftKey("progressionStrategy"), "linear");

  const [coachAssigned, setCoachAssigned] = useState(false);
  const canChooseMode = canManageProgression(user, effectiveRole) && (!isAssignedClientProgram || coachAssigned);
  const [autoProgressionEnabled, setAutoProgressionEnabled] = useSessionDraft(draftKey("autoProgressionEnabled"), false);
  const [programOptions, setProgramOptions] = useSessionDraft(draftKey("programOptions"),
    () => isNewRoute && canChooseMode ? { progressionMode: "assisted" } : {});
  const progressionMode = readProgressionMode({ auto_suivi: autoProgressionEnabled, options: programOptions });

  const [sessions, setSessions] = useSessionDraft(draftKey("sessions"), () => [
    {
      name: t("programBuilder.sessionN", "Séance {{n}}", { n: 1 }),
      useSections: true,
      echauffement: [],
      corps: [],
      bonus: [],
      retourCalme: [],
    },
  ], { memoryOnly: true });

  useEffect(() => {
    if (!sessions.some(session => session.useSections !== true)) return;
    setSessions(previous => previous.map(session =>
      session.useSections === true ? session : ensureSessionShape(session, programmeGoal)
    ));
  }, [sessions, setSessions, programmeGoal]);

  const [activeTab, setActiveTab] = useSessionDraft(draftKey("activeTab"), 0);
  const [currentSection, setCurrentSection] = useState("corps");
  const [editIndex, setEditIndex] = useState(null);
  const [expandedIndex, setExpandedIndex] = useState(null);
  const [isSaved, setIsSaved] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const creationOperationRef = useRef(null);
  const assignmentOperationRef = useRef(null);
  const assignmentBusyRef = useRef(false);
  const [assigningProgram, setAssigningProgram] = useState(false);
  const [builderAccessDenied, setBuilderAccessDenied] = useState(false);
  const [hasModifications, setHasModifications] = useState(false);

  const progressionPlan = useMemo(
    () => buildProgressionPlan(programActiveWeeks, progressionStrategy),
    [programActiveWeeks, progressionStrategy]
  );

  const nameTouchedRef = useRef(false);
  const demoRestoreRef = useRef(null);

  const [weightUnit, setWeightUnit] = useState(() => {
    const ls = localSessionStorage.getItem("byl_weight_unit");
    return ["kg", "lbs"].includes(ls) ? ls : "kg";
  });

  const [speedUnit, setSpeedUnit] = useState(() => {
    const ls = localSessionStorage.getItem("byl_speed_unit");
    return ["kmh", "mph"].includes(ls) ? ls : "kmh";
  });

  const [distanceUnit, setDistanceUnit] = useState(() => {
    const ls = localSessionStorage.getItem("byl_distance_unit");
    return ["m", "mi"].includes(ls) ? ls : "m";
  });

  useEffect(() => {
    const onDemo = (event) => {
      const active = !!event.detail?.active;
      if (active) {
        if (demoRestoreRef.current) return;
        demoRestoreRef.current = {
          programName,
          programmeGoal,
          objectifUI,
          programActiveWeeks,
          progressionStrategy,
          sessions,
          activeTab,
          currentSection,
          isSaved,
          hasModifications,
        };

        const demoWarmup = normalizeExercise(
          {
            id: "tour-demo-warmup",
            nom: "Mobilisation hanches",
            groupe_musculaire: "Échauffement",
            type_exercice: "mobilisation articulaire",
            "Durée (min:sec)": 180,
            "Repos (min:sec)": 30,
            notes: "Préparer l'amplitude avant les exercices principaux.",
            notesEnabled: true,
          },
          "Renforcement général"
        );
        const demoMain = normalizeExercise(
          {
            id: "tour-demo-squat",
            nom: "Goblet squat",
            groupe_musculaire: "Jambes",
            type_exercice: "musculation",
            "Séries": 4,
            "Répétitions": 10,
            "Charge": 16,
            "Repos (min:sec)": 90,
            tempo: "3-1-1",
            notes: "Garder le buste haut et contrôler la descente.",
            notesEnabled: true,
          },
          "Renforcement général"
        );
        const demoCooldown = normalizeExercise(
          {
            id: "tour-demo-stretch",
            nom: "Étirement quadriceps",
            groupe_musculaire: "Retour au calme",
            type_exercice: "stretching",
            "Durée (min:sec)": 120,
            notes: "Respiration lente, sans douleur.",
            notesEnabled: true,
          },
          "Renforcement général"
        );

        setProgramName("Programme démo - Renforcement");
        setProgrammeGoal("Renforcement général");
        setObjectifUI("strength");
        setProgramActiveWeeks(4);
        setProgramActiveWeeksInput("4");
        setProgressionStrategy("linear");
        setSessions([
          {
            name: "Séance 1 - Bases",
            useSections: true,
            echauffement: [demoWarmup],
            corps: [demoMain],
            bonus: [],
            retourCalme: [demoCooldown],
          },
          {
            name: "Séance 2 - Progression",
            useSections: true,
            echauffement: [],
            corps: [
              normalizeExercise(
                {
                  id: "tour-demo-row",
                  nom: "Rowing haltères",
                  groupe_musculaire: "Dos",
                  type_exercice: "musculation",
                  "Séries": 3,
                  "Répétitions": 12,
                  "Repos (min:sec)": 75,
                },
                "Renforcement général"
              ),
            ],
            bonus: [],
            retourCalme: [],
          },
        ]);
        setActiveTab(0);
        setCurrentSection("corps");
        setIsSaved(true);
        setHasModifications(false);
        return;
      }

      if (!demoRestoreRef.current) return;
      const restore = demoRestoreRef.current;
      demoRestoreRef.current = null;
      setProgramName(restore.programName);
      setProgrammeGoal(restore.programmeGoal);
      setObjectifUI(restore.objectifUI);
      setProgramActiveWeeks(restore.programActiveWeeks || 4);
      setProgramActiveWeeksInput(String(sanitizeActiveWeeks(restore.programActiveWeeks || 4)));
      setProgressionStrategy(sanitizeProgressionStrategy(restore.progressionStrategy));
      setSessions(restore.sessions);
      setActiveTab(restore.activeTab);
      setCurrentSection(restore.currentSection);
      setIsSaved(restore.isSaved);
      setHasModifications(restore.hasModifications);
    };

    window.addEventListener("byl:builder-demo", onDemo);
    return () => {
      window.removeEventListener("byl:builder-demo", onDemo);
    };
  }, [activeTab, currentSection, hasModifications, isSaved, objectifUI, programActiveWeeks, progressionStrategy, programName, programmeGoal, sessions]);

  const localEditTimeRef = useRef(0);
  const ignoreSnapsUntilRef = useRef(0);

  const markDirty = useCallback(() => {
    setIsSaved(false);
    setHasModifications(true);
    localEditTimeRef.current = Date.now();
    ignoreSnapsUntilRef.current = Date.now() + 1500;
  }, []);

  const [clients, setClients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const deferredSearch = useDeferredValue(searchTerm);
  const [loadingClients, setLoadingClients] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [assignmentPlacement, setAssignmentPlacement] = useState('separate');
  const publicationText = builderPublicationCopy[(i18n.resolvedLanguage || i18n.language || 'fr').split('-')[0]] || builderPublicationCopy.fr;
  const [publicationMode, setPublicationMode] = useState('library');
  const [publishingProgram, setPublishingProgram] = useState(false);
  const [publicationError, setPublicationError] = useState('');
  const [clientsLoadError, setClientsLoadError] = useState(false);
  const [createdForPublication, setCreatedForPublication] = useState(false);
  const publicationBusyRef = useRef(false);
  const confirmedPublicationRef = useRef(null);
  const pendingContextClientRef = useRef(null);
  const [completionHistory, setCompletionHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const assignModal = useDisclosure();
  const loadAssignableClients = useCallback(async () => {
    const effectiveCoachUid = isAdminCoachMode ? adminCoachId : user?.uid;
    setLoadingClients(true);
    setClientsLoadError(false);
    try {
      let snapshots = [];
      if (user?.role === "admin" && !isAdminCoachMode) {
        snapshots = [
          await saveWithTimeout(
            getDocs(query(collection(db, "clients"), limit(500))),
            7000
          ),
        ];
      } else if (effectiveCoachUid) {
        const clientQueries = [
          query(collection(db, "clients"), where("createdBy", "==", effectiveCoachUid), limit(250)),
          query(collection(db, "clients"), where("coachId", "==", effectiveCoachUid), limit(250)),
          query(
            collection(db, "clients"),
            where("coachIds", "array-contains", effectiveCoachUid),
            limit(250)
          ),
        ];
        snapshots = await saveWithTimeout(
          Promise.all(clientQueries.map((clientQuery) => getDocs(clientQuery).catch(() => ({ docs: [] })))),
          7000
        );
      }

      const clientsById = new Map();
      snapshots.forEach((snapshot) => {
        snapshot.docs.forEach((clientDoc) => {
          clientsById.set(clientDoc.id, { id: clientDoc.id, ...clientDoc.data() });
        });
      });
      setClients([...clientsById.values()]);
    } catch (error) {
      console.error("[program-builder] clients load failed", error);
      setClients([]);
      setClientsLoadError(true);
    } finally {
      setLoadingClients(false);
    }
  }, [adminCoachId, isAdminCoachMode, user?.role, user?.uid]);
  const addClientModal = useDisclosure();
  const closeAddClientModal = () => {
    addClientModal.onClose();
    loadAssignableClients();
  };
  useEffect(() => {
    if (!assignModal.isOpen || loadingClients || !pendingContextClientRef.current) return;
    const requested = pendingContextClientRef.current;
    pendingContextClientRef.current = null;
    const client = clients.find(item => item.id === requested.clientId);
    if (client) {
      setSelectedClient(client);
      setAssignmentPlacement(requested.placement);
      setPublicationMode('assign');
    }
  }, [assignModal.isOpen, clients, loadingClients]);
  const autoProgressionImpactModal = useDisclosure();
  const isFirstLoad = useRef(true);

  const isDraft = !programId;
  const ctaLabel = useBreakpointValue({
    base: isDraft
      ? t("programBuilder.cta.createShort", "Créer")
      : t("programBuilder.cta.saveShort", "Enregistrer"),
    md: isDraft
      ? t("programBuilder.cta.create", "Créer le programme")
      : t("programBuilder.cta.save", "Enregistrer les modifications"),
  });

  const weightStep = useMemo(
    () => (weightUnit === "kg" ? 0.25 : round(kgToLb(0.25), 2)),
    [weightUnit]
  );
  const speedStep = 0.1;

  const setWU = useCallback(
    (u) => {
      const next = ["kg", "lbs"].includes(u) ? u : "kg";
      setWeightUnit(next);
      localSessionStorage.setItem("byl_weight_unit", next);
      markDirty();
    },
    [markDirty]
  );

  const setSU = useCallback(
    (u) => {
      const next = ["kmh", "mph"].includes(u) ? u : "kmh";
      setSpeedUnit(next);
      localSessionStorage.setItem("byl_speed_unit", next);
      markDirty();
    },
    [markDirty]
  );

  const setDU = useCallback(
    (u) => {
      const next = ["m", "mi"].includes(u) ? u : "m";
      setDistanceUnit(next);
      localSessionStorage.setItem("byl_distance_unit", next);
      markDirty();
    },
    [markDirty]
  );

  /* --------- Firestore sync --------- */
  // Keep the subscription stable while using current edits in its callback.
  // Re-subscribing on every keystroke/session change replays cached snapshots.
  const programSnapshotHandlerRef = useRef(null);
  programSnapshotHandlerRef.current = (snap) => {
      if (!snap.exists()) return;

      const now = Date.now();
      if (now < ignoreSnapsUntilRef.current) return;
      if (hasModifications || saving || activeWeeksDirty || activeWeeksSaving) return;

      const data = snap.data();
      setPreparedClientId(data.preparedForClientId || null);
      setPreparedAlreadyValidated(Boolean(data.validatedCycleAssignmentId));
      loadedTemplateRevision.current = data._rev || 0;
      loadedProgramFingerprint.current = programFingerprint(data);

      const rawSessions =
        Array.isArray(data.sessions) && data.sessions.length
          ? data.sessions
          : [
              {
                name: "",
                useSections: true,
                echauffement: [],
                corps: [],
                bonus: [],
                retourCalme: [],
              },
            ];

      const objectifTech = data.objectif || "";
      const objectifUiKey = data.objectifUI || "";

      const normalized = rawSessions.map((s) => ensureSessionShape(s, objectifTech));
      const normalizedForcedSections = normalized.map((s) => {
        if (typeof s.useSections !== "boolean") return { ...s, useSections: true };
        return s;
      });

      const normalizedWithNames = applyAutoSessionNumbering(normalizedForcedSections, t);

      const nbSeances =
        Number(data.nbSeances) || Number(normalizedWithNames?.length) || 1;
      const defaultName = makeDefaultProgramName(objectifUiKey, objectifTech, nbSeances);

      setCoachAssigned(isCoachAssignedProgramme(data, isAdminCoachMode ? adminCoachId : user?.uid));
      const incomingAuto = readAutoProgressionEnabled(data);
      const incomingDisplayUnits = readDisplayUnits(data);

      const incomingState = {
        nomProgramme: data.nomProgramme || "",
        objectif: objectifTech || "",
        objectifUI: objectifUiKey || "",
        activeWeeks: sanitizeActiveWeeks(data.activeWeeks ?? data.durationWeeks ?? 4),
        progressionStrategy: sanitizeProgressionStrategy(
          data.progressionStrategy || data.progressionModel || data.progression?.strategy
        ),
        autoProgressionEnabled: incomingAuto,
        sessions: normalizedWithNames,
        options: data.options || {},
        displayUnits: incomingDisplayUnits,
      };

      const currentState = {
        nomProgramme: programName,
        objectif: programmeGoal,
        objectifUI,
        activeWeeks: sanitizeActiveWeeks(programActiveWeeks),
        progressionStrategy: sanitizeProgressionStrategy(progressionStrategy),
        autoProgressionEnabled,
        sessions,
        options: programOptions || {},
        displayUnits: sanitizeDisplayUnits({
          weight: weightUnit,
          speed: speedUnit,
          distance: distanceUnit,
        }),
      };

      if (deepEqual(incomingState, currentState)) {
        isFirstLoad.current = false;
        return;
      }

      if (now - localEditTimeRef.current > 2000) {
        setProgrammeGoal(objectifTech || "");
        setObjectifUI(objectifUiKey || "");

        if (
          !nameTouchedRef.current &&
          isLegacyAutoName(incomingState.nomProgramme, objectifUiKey, objectifTech, nbSeances)
        ) {
          setProgramName(defaultName);
        } else {
          setProgramName(incomingState.nomProgramme || defaultName);
        }

        setProgramOptions(incomingState.options || {});
        setProgramActiveWeeks(incomingState.activeWeeks);
        setProgramActiveWeeksInput(String(incomingState.activeWeeks));
        setProgressionStrategy(incomingState.progressionStrategy);
        setAutoProgressionEnabled(!!incomingState.autoProgressionEnabled);

        const units = incomingState.displayUnits || DEFAULT_DISPLAY_UNITS;
        setWeightUnit(units.weight);
        setSpeedUnit(units.speed);
        setDistanceUnit(units.distance);

        localSessionStorage.setItem("byl_weight_unit", units.weight);
        localSessionStorage.setItem("byl_speed_unit", units.speed);
        localSessionStorage.setItem("byl_distance_unit", units.distance);

        setSessions(incomingState.sessions);
        setIsSaved(true);
        setHasModifications(false);
        isFirstLoad.current = false;
      }
  };
  useEffect(() => {
    if (!programDocRef) return undefined;
    return onSnapshot(programDocRef, (snap) => programSnapshotHandlerRef.current(snap), () => setBuilderAccessDenied(true));
  }, [programDocRef]);

  useEffect(() => {
    loadAssignableClients();
  }, [loadAssignableClients]);

  const filtered = useMemo(
    () => builderClientChoices(clients, deferredSearch),
    [clients, deferredSearch]
  );

  useEffect(() => {
    let cancelled = false;
    let unsubscribeHistory = () => {};

    async function loadClientExerciseHistory() {
      if (!historyClientId || !programId) {
        setCompletionHistory([]);
        setHistoryLoading(false);
        return;
      }

      setHistoryLoading(true);
      try {
        const stopHistorySubscription = await subscribeClientCompletionHistory(
          historyClientId,
          isAssignedClientProgram ? programId : null,
          (rows) => {
            if (cancelled) return;
            setCompletionHistory(rows);
            setHistoryLoading(false);
          },
          (error) => {
            console.error("load builder completion history error:", error);
            if (!cancelled) setHistoryLoading(false);
          }
        );
        if (cancelled) stopHistorySubscription();
        else unsubscribeHistory = stopHistorySubscription;
      } catch (e) {
        console.error("load builder completion history error:", e);
        if (!cancelled) setCompletionHistory([]);
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    }

    loadClientExerciseHistory();

    return () => {
      cancelled = true;
      unsubscribeHistory();
    };
  }, [isAssignedClientProgram, historyClientId, programId]);

  useEffect(() => {
    if (!isAssignedClientProgram || !programId || historyLoading || isFirstLoad.current) return;

    const currentProgramCompletions = completionHistory.filter(
      (record) => String(record?.programId || "") === String(programId)
    );
    if (!currentProgramCompletions.length) return;

    const result = applyValidatedPerformanceToSessions(sessions, currentProgramCompletions, {
      programId,
      clientId,
    });
    if (!result.updatedCount || deepEqual(result.sessions, sessions)) return;

    setSessions(result.sessions);
    markDirty();
  }, [
    clientId,
    completionHistory,
    historyLoading,
    isAssignedClientProgram,
    markDirty,
    programId,
    sessions,
  ]);

  const [arrival, setArrival] = useState(null);
  const cardMotion = useMemo(createCardMotion, []);
  React.useLayoutEffect(() => cardMotion.cancel, [cardMotion, activeTab, currentSection]);
  const exerciseListRef = useRef(null);

  /* --------- Ajout / Remplacement depuis la banque --------- */
  useEffect(() => {
    if (!selectedExercises.length) return;

    const ids = selectedExercises.map(() => uid());
    const source = bankSource?.current;
    if (bankSource) bankSource.current = null;
    const outgoing = replaceIndex !== null && ids.length === 1
      ? captureOutgoing(exerciseListRef.current, replaceIndex) : null;
    startTransition(() => {
      setArrival({ ids, source, outgoing });
      setSessions((prev) => {
        const next = [...prev];
        const s = { ...next[activeTab] };

        const list = s.useSections
          ? s[currentSection]
            ? [...s[currentSection]]
            : []
          : s.exercises
          ? [...s.exercises]
          : [];

        if (replaceIndex !== null && selectedExercises.length === 1) {
          const incoming = normalizeExercise(selectedExercises[0], programmeGoal);

          const prevEx = list[replaceIndex];
          if (prevEx) {
            incoming.optionsOrder = prevEx.optionsOrder || incoming.optionsOrder;
            (incoming.optionsOrder || []).forEach((opt) => {
              if (prevEx[opt] != null) incoming[opt] = prevEx[opt];
            });
            incoming.notesEnabled = prevEx.notesEnabled || false;
            incoming.notes = prevEx.notes || "";
            incoming.useAdvancedSets = prevEx.useAdvancedSets || false;
            incoming.sets = structuredClone(prevEx.sets || []);
            incoming.linkNext = !!prevEx.linkNext;

            Object.assign(incoming, ensureSetsLengthPure(incoming));
          }

          incoming.id = ids[0];
          list[replaceIndex] = incoming;
        } else {
          selectedExercises.forEach((ex, index) => {
            const item = normalizeExercise(ex, programmeGoal);
            item.id = ids[index];
            list.push(item);
          });
        }

        if (s.useSections) s[currentSection] = list;
        else s.exercises = list;
        next[activeTab] = s;
        return applyAutoSessionNumbering(next, t);
      });

      markDirty();

      if (replaceIndex !== null) setReplaceIndex && setReplaceIndex(null);
      setSelectedExercises([]);
    });
  }, [
    selectedExercises,
    bankSource,
    activeTab,
    currentSection,
    replaceIndex,
    programmeGoal,
    setReplaceIndex,
    setSelectedExercises,
    t,
    markDirty,
  ]);

  const serverDraftValue = useMemo(() => ({programName,programmeGoal,objectifUI,programActiveWeeks,progressionStrategy,
    autoProgressionEnabled,programOptions,sessions,weightUnit,speedUnit,distanceUnit}),
    [programName,programmeGoal,objectifUI,programActiveWeeks,progressionStrategy,autoProgressionEnabled,programOptions,sessions,weightUnit,speedUnit,distanceUnit]);
  const serverDraft = useProgramDraft({programId:isNewRoute&&!programId?null:programDocRef?.id||null,
    clientId:clientId||null,coachId:adminCoachId||user?.uid},serverDraftValue,hasModifications||activeWeeksDirty, saved => {
      setProgramName(saved.programName||'');setProgrammeGoal(saved.programmeGoal||'');setObjectifUI(saved.objectifUI||'');
      setProgramActiveWeeks(saved.programActiveWeeks||4);setProgramActiveWeeksInput(String(saved.programActiveWeeks||4));
      setProgressionStrategy(saved.progressionStrategy||'linear');setAutoProgressionEnabled(saved.autoProgressionEnabled!==false);
      setProgramOptions(saved.programOptions||{});setSessions(saved.sessions||[]);
      setWeightUnit(saved.weightUnit||'kg');setSpeedUnit(saved.speedUnit||'kmh');setDistanceUnit(saved.distanceUnit||'m');markDirty();
    });
  const saveBuilderDoc = (ref,patch) => updateDoc(ref,patch,undefined,{expectedFingerprint:loadedProgramFingerprint.current});

  /* --------- Créer / Enregistrer --------- */
  const saveProgramme = useCallback(async ({ stayInBuilder = false } = {}) => {
    if (savingRef.current) return;
    if (!navigator.onLine || serverDraft.status === 'Conflit à résoudre' || serverDraft.status === 'Accès refusé' || serverDraft.remote) {
      toast({title:'Publication indisponible',description:'Reconnectez-vous et résolvez le brouillon avant de publier.',status:'warning'});return;
    }
    savingRef.current = true;
    const savedEditTime = localEditTimeRef.current;
    const savedRevision = Date.now();
    if (programId && programDocRef && !hasModifications && !activeWeeksDirty) {
      try {
        setSaving(true);
        const syncResult = !isAssignedClientProgram
          ? await syncSavedProgram(programId)
          : { syncedAssignments: 0 };
        await serverDraft.complete();
        if (localEditTimeRef.current !== savedEditTime) return;
        if (syncResult.pending) return;
        toast({
          title: t("programBuilder.toasts.alreadySavedTitle", "Programme déjà enregistré"),
          description: syncResult.syncedAssignments > 0
            ? `${syncResult.syncedAssignments} programmation${syncResult.syncedAssignments > 1 ? "s" : ""} client ${syncResult.syncedAssignments > 1 ? "ont" : "a"} été resynchronisée${syncResult.syncedAssignments > 1 ? "s" : ""}.`
            : t(
                "programBuilder.toasts.alreadySavedDesc",
                "Aucune nouvelle modification à enregistrer."
              ),
          status: "success",
          duration: 1600,
          position: "bottom",
        });
        if (stayInBuilder) return { id: programId, editVersion: savedEditTime };
        if (returnToAfterSave) navigate(returnToAfterSave, { replace: true });
        else navigate(-1);
      } catch (error) {
        toast({
          title: t("programBuilder.toasts.errorTitle", "Erreur"),
          description: error?.message || "La synchronisation des clients a échoué.",
          status: "error",
          duration: 3000,
          position: "bottom",
        });
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
      return;
    }

    try {
      setSaving(true);

      const nbSeances = sessions?.length || 1;
      const defaultName = makeDefaultProgramName(objectifUI, programmeGoal, nbSeances);

      const finalName =
        !nameTouchedRef.current &&
        isLegacyAutoName(programName, objectifUI, programmeGoal, nbSeances)
          ? defaultName
          : programName || defaultName;

      const sessionsToSave = applyAutoSessionNumbering(sessions, t).map((sess) => {
        const s = structuredClone(sess);
        if (s.useSections) {
          sectionDefs.forEach(({ key }) => {
            s[key] = (s[key] || []).map((ex) => serializeExerciseForSave(ex));
          });
        } else {
          s.exercises = (s.exercises || []).map((ex) => serializeExerciseForSave(ex));
        }
        return s;
      });

      if (!programId && !clientId) {
        const payload = {
          nomProgramme: finalName,
          name: finalName,
          objectif: programmeGoal || "",
          ...(objectifUI ? { objectifUI } : {}),
          activeWeeks: sanitizeActiveWeeks(programActiveWeeks),
          durationWeeks: sanitizeActiveWeeks(programActiveWeeks),
          ...buildProgressionTemplateData(progressionStrategy),
          ...progressionFlags(autoProgressionEnabled, programOptions),
          displayUnits: sanitizeDisplayUnits({
            weight: weightUnit,
            speed: speedUnit,
            distance: distanceUnit,
          }),
          sessions: sessionsToSave,
          createdAt: serverTimestamp(),
          createdBy: createdByForSave,
          createdByName: createdByNameForSave,
          clubId: user?.clubId || null,
          clubName: user?.clubName || null,
          assignedTo: null,
          _rev: Date.now(),
        };

        const created = await confirmOperation(creationOperationRef, `${createdByForSave}:new-program`, () =>
          createProgramCreationOperation({ db, payload, editVersion: savedEditTime })
        );
        setProgramId(created.id);
        if (stayInBuilder) setCreatedForPublication(true);
        isFirstLoad.current = false;

        if (localEditTimeRef.current !== created.editVersion) return;
        setIsSaved(true);
        setHasModifications(false);
        setActiveWeeksDirty(false);

        toast({
          title: t("programBuilder.toasts.createdTitle", "Programme créé"),
          description: t(
            "programBuilder.toasts.saved",
            "Modifications enregistrées avec succès."
          ),
          status: "success",
          duration: 1800,
          position: "bottom",
        });

        await serverDraft.complete();
        clearSessionDrafts(draftScope);
        if (localEditTimeRef.current !== created.editVersion) return;
        if (stayInBuilder) {
          navigate(`/exercise-bank/program-builder/${created.id}${location.search}`, { replace: true, state: location.state });
          return { id: created.id, editVersion: created.editVersion };
        }
        navigate(HOME_PATH, { replace: true });
        return;
      }

      if (programDocRef) {
        await awaitSaved(
          saveBuilderDoc(programDocRef, {
            nomProgramme: finalName,
            name: finalName,
            objectif: programmeGoal || "",
            ...(objectifUI ? { objectifUI } : {}),
            activeWeeks: sanitizeActiveWeeks(programActiveWeeks),
            durationWeeks: sanitizeActiveWeeks(programActiveWeeks),
            ...(isAssignedClientProgram
              ? buildAssignedProgressionUpdate(progressionStrategy, progressionPlan)
              : buildProgressionTemplateUpdate(progressionStrategy)),
            ...progressionFlags(autoProgressionEnabled, programOptions),
            displayUnits: sanitizeDisplayUnits({
              weight: weightUnit,
              speed: speedUnit,
              distance: distanceUnit,
            }),
            sessions: sessionsToSave,
            ...(isAssignedClientProgram
              ? {
                  seances: deleteField(),
                  totalSessions: sessionsToSave.length,
                  nbSeances: sessionsToSave.length,
                }
              : {}),
            updatedAt: serverTimestamp(),
            _rev: savedRevision,
          })
        );
        loadedTemplateRevision.current = savedRevision;
        const syncResult = !isAssignedClientProgram && programId
          ? await syncSavedProgram(programId)
          : { syncedAssignments: 0 };
        await serverDraft.complete();

        if (localEditTimeRef.current !== savedEditTime) return;
        setIsSaved(true);
        setHasModifications(false);
        setActiveWeeksDirty(false);

        if (syncResult.pending) return;
        toast({
          title: t("programBuilder.toasts.savedTitle", "Modifications enregistrées"),
          description: syncResult.syncedAssignments > 0
            ? `Programme sauvegardé et mis à jour pour ${syncResult.syncedAssignments} client${syncResult.syncedAssignments > 1 ? "s" : ""}.`
            : t("programBuilder.toasts.savedDesc", "Ton programme a bien été sauvegardé."),
          status: "success",
          duration: 1800,
          position: "bottom",
        });

        if (stayInBuilder) return { id: programId, editVersion: savedEditTime };
        if (returnToAfterSave) navigate(returnToAfterSave, { replace: true });
        else navigate(-1);
      }
    } catch (e) {
      const isTimeout = e?.code === "program-save-timeout";
      toast({
        title: t("programBuilder.toasts.errorTitle", "Erreur"),
        description: isTimeout
          ? t(
              "programBuilder.toasts.saveTimeout",
              "La connexion met trop de temps. Le chargement a été arrêté ; tu peux réessayer sans recharger la page."
            )
          : e.message,
        status: "error",
        duration: 3000,
        position: "bottom",
      });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [
    serverDraft,
    programDocRef,
    programId,
    clientId,
    hasModifications,
    activeWeeksDirty,
    programName,
    programActiveWeeks,
    programmeGoal,
    objectifUI,
    progressionStrategy,
    progressionPlan,
    isAssignedClientProgram,
    autoProgressionEnabled,
    sessions,
    programOptions,
    weightUnit,
    speedUnit,
    distanceUnit,
    createdByForSave,
    createdByNameForSave,
    navigate,
    HOME_PATH,
    returnToAfterSave,
    location.search,
    location.state,
    t,
    toast,
  ]);

  async function validateForPreparedClient() {
    if (!preparedClientId || !programId || savingRef.current || assignmentBusyRef.current) return;
    savingRef.current = true;
    setValidatingCycle(true);
    try {
      const sessionsToSave = applyAutoSessionNumbering(sessions, t).map(session => {
        const next = structuredClone(session);
        for (const key of next.useSections ? sectionDefs.map(section => section.key) : ['exercises']) next[key] = (next[key] || []).map(serializeExerciseForSave);
        return next;
      });
      const weeks = sanitizeActiveWeeks(programActiveWeeksInput);
      const payload = {
        name: programName, nomProgramme: programName, sessions: sessionsToSave,
        objectif: programmeGoal || '', objectifUI: objectifUI || '', activeWeeks: weeks, durationWeeks: weeks,
        totalSessions: sessionsToSave.length, nbSeances: sessionsToSave.length,
        displayUnits: sanitizeDisplayUnits({ weight: weightUnit, speed: speedUnit, distance: distanceUnit }),
        ...buildAssignedProgressionUpdate(progressionStrategy, buildProgressionPlan(weeks, progressionStrategy)),
        ...progressionFlags(autoProgressionEnabled, programOptions),
        _rev: Date.now(),
      };
      await confirmOperation(cycleValidationOperation, `${programId}:${preparedClientId}:${localEditTimeRef.current}`, () => createCycleValidationOperation({ db, programId, clientId: preparedClientId, payload, expectedRevision: loadedTemplateRevision.current }));
      setHasModifications(false);
      setIsSaved(true);
      toast({ status: 'success', title: validationText[2] });
      navigate(`/clients/${preparedClientId}#training-cycles`);
    } catch {
      toast({ status: 'error', title: validationText[3], duration: 6000 });
    } finally {
      savingRef.current = false;
      setValidatingCycle(false);
    }
  }

  const handleAssign = useCallback(async (publication) => {
    const assignmentProgramId = publication?.id || programId;
    if (!selectedClient || !clients.some(client => client.id === selectedClient.id) || !assignmentProgramId || assignmentBusyRef.current) return false;
    if (publication && publication.editVersion !== localEditTimeRef.current) return false;
    if (savingRef.current || (!publication && (hasModifications || activeWeeksDirty))) {
      toast({ title: "Enregistrement requis", description: "Enregistre les dernières modifications du programme avant de l’assigner.", status: "info", duration: 3500 });
      return;
    }
    assignmentBusyRef.current = true;
    setAssigningProgram(true);
    let autoLoadCount = 0;
    // Reuse this read across transaction retries; the template stays transactional.
    let historyPromise;
    try {
      await confirmOperation(assignmentOperationRef, `${createdByForSave}:${selectedClient.id}:${assignmentProgramId}:${assignmentPlacement}`, () =>
        createProgramAssignmentOperation({
          db, clientId: selectedClient.id, programId: assignmentProgramId, coachId: createdByForSave, updateTemplate: true,
          placement: assignmentPlacement,
          loadProgram: async (transaction) => {
            const templateSnap = await transaction.get(doc(db, "programmes", assignmentProgramId));
            if (!templateSnap.exists()) throw new Error("Programme introuvable.");
            const template = templateSnap.data();
            historyPromise ||= template.cyclePreparation ? Promise.resolve([]) : loadClientCompletionHistory(selectedClient.id).catch((e) => {
              console.warn("load selected client history before assignment error:", e);
              return [];
            });
            const selectedClientHistory = await historyPromise;

            const { sessions: sessionsToAssign, appliedCount } = applyHistoryLoadsToSessions(
              template.sessions || template.seances || [],
              selectedClientHistory,
              t
            );
            autoLoadCount = appliedCount;
            const finalName = template.nomProgramme || template.name || programName;
            const assignedWeeks = sanitizeActiveWeeks(template.activeWeeks ?? template.durationWeeks ?? 4);
            const assignedStrategy = sanitizeProgressionStrategy(template.progressionStrategy);
            return {
              ...template,
              nomProgramme: finalName,
              name: finalName,
              programId: assignmentProgramId,
              fromTemplateId: assignmentProgramId,
              templateId: assignmentProgramId,
              origin: "coach-assign",
              origine: "coach-assign",
              assignedAt: serverTimestamp(),
              createdAt: serverTimestamp(),
              clientId: selectedClient.id,
              clientNom: selectedClient.fullName || selectedClient.name || selectedClient.email || "",
              sessions: sessionsToAssign,
              objectif: template.objectif || template.objectifUI || "",
              objectifUI: template.objectifUI || "",
              activeWeeks: assignedWeeks,
              durationWeeks: assignedWeeks,
              ...buildAssignedProgressionUpdate(assignedStrategy, buildProgressionPlan(assignedWeeks, assignedStrategy)),
              totalSessions: sessionsToAssign.length || null,
              nbSeances: sessionsToAssign.length || null,
              coachId: createdByForSave,
              createdBy: createdByForSave,
              createdByName: createdByNameForSave,
              assignedBy: createdByForSave,
              clubId: user?.clubId || null,
              clubName: user?.clubName || null,
              progress: 0,
              status: "active",
            };
          },
        })
      );
      assignModal.onClose();
      toast({
        title: t("programBuilder.toasts.assigned", "Programme assigné"),
        description:
          autoLoadCount > 0
            ? t(
                "programBuilder.toasts.historyLoadsApplied",
                "{{count}} suggestion(s) RM ajoutée(s) depuis l'historique client.",
                { count: autoLoadCount }
              )
            : undefined,
        status: "success",
        duration: 3000,
        position: "bottom",
      });
      navigate(HOME_PATH);
      return true;
    } catch (error) {
      const previousConfirmed = error?.code === "write-previous-confirmed";
      toast({ title: previousConfirmed ? "Opération précédente confirmée" : t("programBuilder.toasts.errorTitle", "Erreur"), description: error?.message || "L’assignation n’a pas pu être confirmée.", status: previousConfirmed ? "info" : "error", duration: 4000, position: "bottom" });
      return false;
    } finally {
      assignmentBusyRef.current = false;
      setAssigningProgram(false);
    }
  }, [
    selectedClient,
    clients,
    assignmentPlacement,
    programId,
    hasModifications,
    activeWeeksDirty,
    t,
    programName,
    createdByForSave,
    createdByNameForSave,
    user?.clubId,
    user?.clubName,
    assignModal,
    toast,
    navigate,
    HOME_PATH,
  ]);

  const openPublicationDialog = (mode = 'library') => {
    if (savingRef.current || assignmentBusyRef.current || publicationBusyRef.current) return;
    const requestedClientId = location.state?.assignmentClientId || location.state?.clientId;
    const contextClient = requestedClientId ? clients.find(client => client.id === requestedClientId) : null;
    const requestedPlacement = ['separate', 'current', 'next'].includes(location.state?.assignmentPlacement)
      ? location.state.assignmentPlacement : 'separate';
    pendingContextClientRef.current = !programId && requestedClientId && loadingClients && !contextClient
      ? { clientId: requestedClientId, placement: requestedPlacement } : null;
    setPublicationMode(contextClient && !programId ? 'assign' : mode);
    setSelectedClient(contextClient || null);
    setAssignmentPlacement(contextClient && !programId ? requestedPlacement : 'separate');
    setSearchTerm('');
    setPublicationError('');
    assignModal.onOpen();
  };
  const closePublicationDialog = () => {
    if (!publicationBusyRef.current && !savingRef.current && !assignmentBusyRef.current) assignModal.onClose();
  };
  const submitPublication = async () => {
    if (publicationBusyRef.current || (publicationMode === 'assign' && !selectedClient)) return;
    pendingContextClientRef.current = null;
    setPublishingProgram(true);
    setPublicationError('');
    try {
      const result = await runBuilderPublication({
        lock: publicationBusyRef,
        saved: confirmedPublicationRef.current || (programId && !hasModifications && !activeWeeksDirty ? { id: programId, editVersion: localEditTimeRef.current } : null),
        version: () => localEditTimeRef.current,
        mode: publicationMode,
        save: () => saveProgramme({ stayInBuilder: true }),
        onSaved: saved => { confirmedPublicationRef.current = saved; },
        assign: handleAssign,
      });
      if (result.status === 'saved') {
        assignModal.onClose();
        navigate(returnToAfterSave || HOME_PATH, { replace: true });
      } else if (result.status === 'save-unconfirmed') setPublicationError(publicationText.saveFailed);
      else if (result.status === 'changed') setPublicationError(publicationText.changed);
      else if (result.status === 'assignment-unconfirmed') setPublicationError(publicationText.savedPending);
    } catch (error) {
      setPublicationError(error?.message || publicationText.saveFailed);
    } finally {
      setPublishingProgram(false);
    }
  };

  /* --------- DnD --------- */
  const { strip, panel, prepare, prepareRemoval, cancel, drop } = useBuilderSessionMotion(activeTab, sessions, exerciseListRef);
  const [manualScroll, setManualScroll] = useState(false);
  const dragY = useRef(null);
  const sectionMotion = useBuilderTabMotion(
    sectionDefs.findIndex(section => section.key === currentSection), exerciseListRef
  );

  function selectSession(index, { duplicate = false } = {}) {
    if (activeTab === index) return;
    sectionMotion.cancel();
    if (duplicate) cancel();
    else prepare(index);
    setExpandedIndex(null);
    setReplaceIndex?.(null);
    setActiveTab(index);
  }

  function beforeDrag() {
    sectionMotion.cancel();
    cancel();
    cardMotion.cancel();
  }

  const onDragEndSessions = useCallback(
    (result) => {
      if (!result.destination || result.source.index === result.destination.index) return;
      const from = result.source.index;
      const to = result.destination.index;
      drop.current = { session: true, index: to, keyboard: result.mode === "SNAP" };
      setActiveTab(index => movedIndex(index, from, to));
      setEditIndex(index => movedIndex(index, from, to));
      setSessions((prev) => {
        const copy = [...prev];
        const [m] = copy.splice(result.source.index, 1);
        copy.splice(result.destination.index, 0, m);
        return applyAutoSessionNumbering(copy, t);
      });
      markDirty();
    },
    [t, markDirty, setActiveTab, setSessions, drop]
  );

  const onDragEndExercises = useCallback(
    (result, sIdx, secKey = null) => {
      if (!result.destination) return;
      updateSession(setSessions, sIdx, (sess) => {
        const key = sess.useSections ? secKey : "exercises";
        const list = [...(sess[key] || [])];
        const [m] = list.splice(result.source.index, 1);
        list.splice(result.destination.index, 0, m);
        list.forEach((ex, i) => {
          if (i === list.length - 1 && ex.linkNext) list[i] = { ...ex, linkNext: false };
        });
        sess[key] = list;
      });
      markDirty();
    },
    [markDirty]
  );

  const moveExerciseTo = useCallback(
    (fromKey, toKey, idx) => {
      updateSession(setSessions, activeTab, (sess) => {
        sess[fromKey] ||= [];
        sess[toKey] ||= [];
        const from = [...sess[fromKey]];
        const to = [...sess[toKey]];
        const [m] = from.splice(idx, 1);
        if (m) {
          if (idx > 0) from[idx - 1] = { ...from[idx - 1], linkNext: false };
          to.push({ ...m, linkNext: false });
        }
        sess[fromKey] = from;
        sess[toKey] = to;
      });
      markDirty();
    },
    [activeTab, markDirty]
  );

  /* --------- Handlers stables --------- */
  const applyGlobalChange = (eIdx, opt, isWeight, isSpeed, value) => {
    const listKey = sessions[activeTab]?.useSections ? currentSection : "exercises";

    updateExerciseAt(setSessions, activeTab, listKey, eIdx, (item) => {
      if (["Repos (min:sec)", "Durée (min:sec)"].includes(opt)) {
        item[opt] = +value;
      } else if (isWeight) {
        item["Charge (kg)"] = round(
          weightUnit === "kg" ? Number(value) || 0 : lbToKg(Number(value) || 0),
          2
        );
        clearHistoryLoadMeta(item);
      } else if (isSpeed) {
        item["Vitesse"] = round(
          speedUnit === "kmh" ? Number(value) || 0 : mphToKmh(Number(value) || 0),
          2
        );
      } else {
        item[opt] = ["Allure", "Tempo"].includes(opt) ? value : +value;
      }

      Object.assign(item, ensureSetsLengthPure(item));
    });

    if (opt === "Tempo") markDirty();
    else requestAnimationFrame(() => {
      setIsSaved(false);
      setHasModifications(true);
    });

    localEditTimeRef.current = Date.now();
    ignoreSnapsUntilRef.current = Date.now() + 1500;
  };
  const applyGlobalChangeRaf = useRafCallback(applyGlobalChange);

  const onReplaceToggle = useCallback(
    (eIdx) => {
      setReplaceIndex((prev) => (prev === eIdx ? null : eIdx));
    },
    [setReplaceIndex]
  );

  const onDuplicateExercise = useCallback((eIdx) => {
    updateSession(setSessions, activeTab, (session) => {
      const key = session.useSections ? currentSection : "exercises";
      session[key] = duplicateBuilderExercise(session[key] || [], eIdx, uid);
    });
    setExpandedIndex(index => index !== null && index > eIdx ? index + 1 : index);
    setReplaceIndex?.(index => index !== null && index > eIdx ? index + 1 : index);
    markDirty();
  }, [activeTab, currentSection, markDirty, setReplaceIndex]);

  const onDeleteExercise = useCallback(
    (eIdx) => {
      updateSession(setSessions, activeTab, (sess) => {
        const key = sess.useSections ? currentSection : "exercises";
        const list = [...(sess[key] || [])];
        const prev = list[eIdx - 1];
        list.splice(eIdx, 1);
        if (prev?.linkNext) list[eIdx - 1] = { ...prev, linkNext: false };
        const last = list.length - 1;
        if (last >= 0 && list[last].linkNext) list[last] = { ...list[last], linkNext: false };
        sess[key] = list;
      });
      markDirty();
    },
    [activeTab, currentSection, markDirty]
  );

  const deleteWithMotion = useCallback(index => {
    const outgoing = captureOutgoing(exerciseListRef.current, index, true);
    setArrival({ outgoing });
    onDeleteExercise(index);
  }, [onDeleteExercise]);

  const onToggleExpand = useCallback((eIdx) => {
    setExpandedIndex((prev) => (prev === eIdx ? null : eIdx));
  }, []);

  const onOptionsToggle = useCallback(
    (eIdx, opt) => {
      updateSession(setSessions, activeTab, (sess) => {
        const key = sess.useSections ? currentSection : "exercises";
        const list = [...(sess[key] || [])];
        const ex = { ...list[eIdx] };
        const arr = orderExerciseOptions(ex.optionsOrder || []);
        ex.optionsOrder = orderExerciseOptions(arr.includes(opt) ? arr.filter((o) => o !== opt) : [...arr, opt]);
        list[eIdx] = ex;
        sess[key] = list;
      });
      markDirty();
    },
    [activeTab, currentSection, markDirty]
  );

  const onChangeNotes = useCallback(
    (eIdx, val) => {
      const key = sessions[activeTab]?.useSections ? currentSection : "exercises";
      updateExerciseAt(setSessions, activeTab, key, eIdx, (ex) => {
        ex.notes = val;
        ex.notesEnabled = Boolean(val.trim());
      });
      markDirty();
    },
    [sessions, activeTab, currentSection, markDirty]
  );

  const onToggleAdvanced = useCallback(
    (eIdx, checked) => {
      const key = sessions[activeTab]?.useSections ? currentSection : "exercises";
      updateExerciseAt(setSessions, activeTab, key, eIdx, (item) => {
        item.useAdvancedSets = checked;
        if (checked) {
          if (!Array.isArray(item.sets) || item.sets.length === 0) {
            item.sets = makeEmptySets(1);
          }
          Object.assign(item, ensureSetsLengthPure(item));
        } else {
          Object.assign(item, ensureSetsLengthPure(item));
        }
      });
      markDirty();
    },
    [sessions, activeTab, currentSection, markDirty]
  );

  const onFillFromGlobals = useCallback(
    (eIdx) => {
      const key = sessions[activeTab]?.useSections ? currentSection : "exercises";
      updateExerciseAt(setSessions, activeTab, key, eIdx, (item) => {
        Object.assign(item, fillSetsFromGlobalsPure(item));
      });
      markDirty();
    },
    [sessions, activeTab, currentSection, markDirty]
  );

  const onAddSet = useCallback(
    (eIdx) => {
      const key = sessions[activeTab]?.useSections ? currentSection : "exercises";
      updateExerciseAt(setSessions, activeTab, key, eIdx, (item) => {
        item.sets ||= [];
        item.sets = [...item.sets, { _id: uid() }];
        item["Séries"] = item.sets.length;
      });
      markDirty();
    },
    [sessions, activeTab, currentSection, markDirty]
  );

  const onRemoveLastSet = useCallback(
    (eIdx) => {
      const key = sessions[activeTab]?.useSections ? currentSection : "exercises";
      updateExerciseAt(setSessions, activeTab, key, eIdx, (item) => {
        if (Array.isArray(item.sets) && item.sets.length > 1) {
          item.sets = item.sets.slice(0, -1);
          item["Séries"] = item.sets.length;
        }
      });
      markDirty();
    },
    [sessions, activeTab, currentSection, markDirty]
  );

  const onDeleteSet = useCallback(
    (eIdx, i) => {
      const key = sessions[activeTab]?.useSections ? currentSection : "exercises";
      updateExerciseAt(setSessions, activeTab, key, eIdx, (item) => {
        if (Array.isArray(item.sets) && item.sets.length > 1) {
          const copy = [...item.sets];
          copy.splice(i, 1);
          item.sets = copy;
          item["Séries"] = item.sets.length;
        }
      });
      markDirty();
    },
    [sessions, activeTab, currentSection, markDirty]
  );

  const applySetChange = (eIdx, i, field, value) => {
    const key = sessions[activeTab]?.useSections ? currentSection : "exercises";
    updateExerciseAt(setSessions, activeTab, key, eIdx, (item) => {
      const sets = Array.isArray(item.sets) ? [...item.sets] : [];
      const cur = { ...(sets[i] || { _id: uid() }) };
      cur[field] = value;
      sets[i] = cur;
      item.sets = sets;
      item["Séries"] = sets.length;
      if (field === "chargeKg") clearHistoryLoadMeta(item);
    });
    markDirty();
  };
  const onSetChange = useRafCallback(applySetChange);

  const onToggleLinkNext = useCallback(
    (eIdx, checked) => {
      const key = sessions[activeTab]?.useSections ? currentSection : "exercises";
      updateExerciseAt(setSessions, activeTab, key, eIdx, (ex, list) => {
        if (eIdx === list.length - 1 && checked) return;
        ex.linkNext = !!checked;
      });
      markDirty();
    },
    [sessions, activeTab, currentSection, markDirty]
  );

  /* ---------------- Render ---------------- */
  const currentSess = sessions[activeTab] || {};

  const visibleList = useMemo(() => {
    if (!currentSess) return [];
    return currentSess.useSections
      ? currentSess[currentSection] || []
      : currentSess.exercises || [];
  }, [
    currentSess?.useSections,
    currentSess?.echauffement,
    currentSess?.corps,
    currentSess?.bonus,
    currentSess?.retourCalme,
    currentSess?.exercises,
    currentSection,
  ]);

  // Consume the event once. Sorting, restoring a draft or changing tabs must
  // never replay an arrival, and DnD owns the transform of the outer node.
  React.useLayoutEffect(() => {
    if (!arrival) return;
    setArrival(null);
    cardMotion.show(exerciseListRef.current, arrival);
  }, [arrival, cardMotion]);

  const stopScroll = useRef(null);
  const stopExerciseDragAutoScroll = useCallback(() => {
    stopScroll.current?.();
    stopScroll.current = null;
  }, []);

  useEffect(() => stopExerciseDragAutoScroll, [stopExerciseDragAutoScroll]);

  const labels = useMemo(() => {
    const res = [];
    const groups = groupLinked(visibleList);
    let groupNumber = 1;
    groups.forEach((g) => {
      if (g.type === "single") {
        res[g.start] = `${groupNumber}.`;
        groupNumber += 1;
      } else {
        g.items.forEach((_, offset) => {
          res[g.start + offset] = `${groupNumber}${alphaIndex(offset)}`;
        });
        groupNumber += 1;
      }
    });
    for (let i = 0; i < visibleList.length; i++) {
      if (!res[i]) res[i] = `${i + 1}.`;
    }
    return res;
  }, [visibleList]);

  const historyLanguage = i18n.language || i18n.resolvedLanguage || "fr";
  const controlsCopy = builderControlsCopy(historyLanguage);
  const draftDialog = useDisclosure();
  // Retain unchanged exercises' history between keystrokes. A new history
  // snapshot or language invalidates the cache; WeakMap releases old exercises.
  const exerciseHistoryCache = useMemo(() => new WeakMap(), [completionHistory, historyLanguage, t]);
  const exerciseHistoryByKey = useMemo(() => {
    const map = new Map();
    if (!historyClientId) return map;

    visibleList.forEach((ex, index) => {
      if (!ex || typeof ex !== "object") return;
      const key = ex?.id || `${index}`;
      if (!exerciseHistoryCache.has(ex)) {
        exerciseHistoryCache.set(ex, buildExerciseHistoryItemsFromCompletions(completionHistory, ex, t));
      }
      map.set(key, exerciseHistoryCache.get(ex));
    });
    return map;
  }, [completionHistory, exerciseHistoryCache, historyClientId, t, visibleList]);

  const totalTime = useMemo(() => getTotalTime(sessions[activeTab] || {}), [sessions, activeTab]);

  const renderExerciseDraggable = useCallback(
    (ex, eIdx, drProv, { isClone = false, isDragging = false } = {}) => {
      if (!ex) return null;

      const draggableStyle = drProv.draggableProps?.style;
      const style = isDragging
        ? {
            ...draggableStyle,
            zIndex: 1800,
            pointerEvents: "none",
          }
        : draggableStyle;

      return (
        <Box
          ref={drProv.innerRef}
          data-builder-lift={isDragging ? "exercise" : undefined}
          data-builder-row={isClone ? undefined : ex.id}
          data-tour={!isClone && eIdx === 0 ? "builder-demo-exercise" : undefined}
          {...drProv.draggableProps}
          style={style}
        >
          <ExerciseCardRow
            ex={ex}
            index={eIdx}
            displayLabel={labels[eIdx] || `${eIdx + 1}.`}
            sectionEnabled={sessions[activeTab].useSections}
            sectionDefs={sectionDefs}
            isCoach={isCoach}
            weightUnit={weightUnit}
            speedUnit={speedUnit}
            distanceUnit={distanceUnit}
            cardBg={cardBg}
            border={border}
            subBg={subBg}
            textMute={textMute}
            hoverRow={hoverRow}
            softShadow={softShadow}
            strongShadow={strongShadow}
            currentSection={currentSection}
            t={t}
            hasNext={eIdx < visibleList.length - 1}
            onToggleLinkNext={onToggleLinkNext}
            onMoveTo={moveExerciseTo}
            onReplaceToggle={onReplaceToggle}
            replaceIndex={replaceIndex}
            onDelete={deleteWithMotion}
            onDuplicate={onDuplicateExercise}
            onToggleExpand={onToggleExpand}
            expanded={expandedIndex === eIdx}
            onOptionsToggle={onOptionsToggle}
            onGlobalChange={(localEIdx, opt, isW, isS, val) =>
              opt === "Tempo" ? applyGlobalChange(localEIdx, opt, isW, isS, val) : applyGlobalChangeRaf(localEIdx, opt, isW, isS, val)
            }
            onChangeNotes={onChangeNotes}
            onToggleAdvanced={onToggleAdvanced}
            onFillFromGlobals={onFillFromGlobals}
            onAddSet={onAddSet}
            onRemoveLastSet={onRemoveLastSet}
            onDeleteSet={onDeleteSet}
            onSetChange={(localEIdx, i, field, value) =>
              field === "tempo" ? applySetChange(localEIdx, i, field, value) : onSetChange(localEIdx, i, field, value)
            }
            weightStep={weightStep}
            speedStep={speedStep}
            dragHandleProps={drProv.dragHandleProps}
            showClientHistory={Boolean(historyClientId)}
            historyItems={exerciseHistoryByKey.get(ex?.id || `${eIdx}`) || EMPTY_EXERCISE_HISTORY}
            historyLoading={historyLoading}
            historyLanguage={historyLanguage}
          />
        </Box>
      );
    },
    [
      activeTab,
      applyGlobalChange,
      applySetChange,
      applyGlobalChangeRaf,
      border,
      cardBg,
      currentSection,
      distanceUnit,
      expandedIndex,
      hoverRow,
      historyLanguage,
      historyLoading,
      isCoach,
      isAssignedClientProgram,
      labels,
      moveExerciseTo,
      onAddSet,
      onChangeNotes,
      deleteWithMotion,
      onDuplicateExercise,
      onDeleteSet,
      onFillFromGlobals,
      onOptionsToggle,
      onRemoveLastSet,
      onReplaceToggle,
      onSetChange,
      onToggleAdvanced,
      onToggleExpand,
      onToggleLinkNext,
      replaceIndex,
      sessions,
      softShadow,
      speedStep,
      speedUnit,
      strongShadow,
      subBg,
      t,
      textMute,
      visibleList.length,
      weightStep,
      weightUnit,
      exerciseHistoryByKey,
    ]
  );

  const handleDragEndExercises = useCallback(
    (res) => {
      stopExerciseDragAutoScroll();
      if (!res.destination || res.source.index === res.destination.index) return;
      const from = res.source.index;
      const to = res.destination.index;
      drop.current = { index: to };
      setExpandedIndex(index => movedIndex(index, from, to));
      setReplaceIndex?.(index => movedIndex(index, from, to));
      const secKey = sessions[activeTab]?.useSections ? currentSection : null;
      onDragEndExercises(res, activeTab, secKey);
    },
    [sessions, activeTab, currentSection, onDragEndExercises, stopExerciseDragAutoScroll, drop, setReplaceIndex]
  );

  const ctaSize = useBreakpointValue({ base: "sm", md: "md" });
  const ctaPx = useBreakpointValue({ base: 4, md: 6 });
  const progressionDeloadBg = useColorModeValue("green.50", "rgba(34,197,94,0.12)");
  const progressionStrategyOptions = useMemo(
    () => [
      {
        key: "secure",
        label: t("programBuilder.progression.secure", "Sécurisée"),
        detail: t(
          "programBuilder.progression.secureDetail",
          "Adaptation, progression contrôlée puis décharge si le cycle est assez long."
        ),
      },
      {
        key: "linear",
        label: t("programBuilder.progression.linear", "Linéaire"),
        detail: t(
          "programBuilder.progression.linearDetail",
          "Augmentation progressive et régulière de l'intensité."
        ),
      },
      {
        key: "undulating",
        label: t("programBuilder.progression.undulating", "Ondulatoire"),
        detail: t(
          "programBuilder.progression.undulatingDetail",
          "Alternance volume, intensité et consolidation."
        ),
      },
    ],
    [t]
  );
  const selectedProgressionStrategy =
    progressionStrategyOptions.find((option) => option.key === progressionStrategy) ||
    progressionStrategyOptions[0];
  const progressionPhaseLabels = useMemo(
    () => ({
      adaptation: t("programBuilder.progression.phase.adaptation", "Adaptation"),
      progression: t("programBuilder.progression.phase.progression", "Progression"),
      overload: t("programBuilder.progression.phase.overload", "Surcharge"),
      deload: t("programBuilder.progression.phase.deload", "Décharge"),
      base: t("programBuilder.progression.phase.base", "Base"),
      volume: t("programBuilder.progression.phase.volume", "Volume"),
      intensity: t("programBuilder.progression.phase.intensity", "Intensité"),
      consolidation: t("programBuilder.progression.phase.consolidation", "Consolidation"),
    }),
    [t]
  );
  const compactProgressionWeeks = progressionPlan.slice(0, 8);
  const hiddenProgressionWeeksCount = Math.max(0, progressionPlan.length - compactProgressionWeeks.length);

  if (builderAccessDenied || serverDraft.status === 'Accès refusé') return <Box role="alert">Accès au programme refusé.</Box>;

  return (
    <Box
      bg={pageBg}
      sx={{
        "@media (max-width: 768px)": {
          position: "relative",
          width: "100%",
          maxWidth: "100%",
          gridColumn: "1 / -1",
          gridArea: "1 / 1 / -1 / -1",
          overflowX: "clip",
          overflowY: "visible",
        },
      }}
      w="100%"
      maxW="100%"
      gridColumn={{ base: "1 / -1", md: "auto" }}
      gridArea={{ base: "1 / 1 / auto / -1", md: "auto" }}
    >
      <Flex as="fieldset" disabled={validatingCycle} border={0} p={0} m={0} minW={0} direction="column" minH="100%" w="100%" maxW="100%">
        <Box
          as="main"
          data-builder-main-scroll="true"
          flex="1 1 auto"
          overflow="visible"
          pb={{ base: 6, md: 10 }}
          px={{ base: 3, md: 6 }}
          pt={{ base: 3, md: 5 }}
        >
          <Box
            mb={4}
            bg={cardBg}
            borderRadius="22px"
            border="1px solid"
            borderColor={border}
            p={{ base: 3, md: 4 }}
          >
            <Flex data-tour="builder-identity" gap={3} wrap="wrap" align="flex-end" mb={4}>
              <PageBackButton fallbackTo={HOME_PATH} />
              <Box flex="1 1 180px" minW={0}>
                <Text as="label" htmlFor="builder-program-name" display="block" fontSize="sm" fontWeight="semibold" color={textMute} mb={1}>
                  {t("programBuilder.placeholders.name")}
                </Text>
              <Input id="builder-program-name"
                placeholder={t("programBuilder.placeholders.name", "Nom du programme")}
                value={programName}
                onChange={(e) => {
                  nameTouchedRef.current = true;
                  setProgramName(e.target.value);
                  markDirty();
                }}
                bg={cardBg}
                borderRadius="full"
                borderColor={border}
                minW={0}
                w="100%"
                isDisabled={!isCoach}
                h="44px"
                boxShadow="none"
              />

              </Box>
              {serverDraft.remote && <Button variant="outline" size="sm" minH="44px" onClick={draftDialog.onOpen}>{controlsCopy.draft}</Button>}
              <HStack spacing={2} align="center" flexWrap="wrap" flex="0 1 auto" minH="44px" marginInlineStart="auto" role="status" aria-live="polite">
                <Box
                  boxSize={2.5}
                  bg={isSaved && !activeWeeksDirty ? "green.400" : "orange.400"}
                  borderRadius="full"
                />
                <Text fontSize="sm" color={textMute} whiteSpace="nowrap" fontWeight="medium">
                  {isSaved && !activeWeeksDirty
                    ? t("programBuilder.status.saved", "Sauvegardé")
                    : saving || activeWeeksSaving
                    ? t("programBuilder.status.saving", "Sauvegarde...")
                    : t("programBuilder.status.unsaved", "Non sauvé")}
                </Text>
              </HStack>
            </Flex>
            {(serverDraft.status === 'Échec de sauvegarde' || serverDraft.status === 'Conflit à résoudre') && <Box role="alert" mb={3}>
              <Text>{serverDraft.status === 'Conflit à résoudre' ? controlsCopy.conflict : controlsCopy.saveError}</Text>
              {serverDraft.status === 'Échec de sauvegarde' && <Button variant="outline" minH="44px" onClick={serverDraft.retry}>{controlsCopy.retry}</Button>}
              {serverDraft.status === 'Conflit à résoudre' && <Text fontSize="sm">{controlsCopy.conflictHelp}</Text>}
            </Box>}
            <Flex gap={3} wrap="wrap" align="flex-end" mb={3}>
              <Box flex="2 1 230px" minW={0}>
                <Text as="label" htmlFor="menu-button-builder-program-goal" display="block" fontSize="sm" fontWeight="semibold" color={textMute} mb={1}>
                  {t("programBuilder.header.goal")}
                </Text>
                <GoalMenu
                  value={programmeGoal}
                  options={[
                    { value: "", label: controlsCopy.chooseGoal },
                    ...(programmeGoal && !PROGRAM_GOALS.some(goal => goal.value === programmeGoal)
                      ? [{ value: programmeGoal, label: programmeGoal }] : []),
                    ...PROGRAM_GOALS.map(goal => ({ value: goal.value, label: t(`autoQ.goals.${goal.labelKey}`) })),
                  ]}
                  onChange={value => {
                    setProgrammeGoal(value);
                    setObjectifUI(value);
                    markDirty();
                  }}
                  bg={cardBg} border={border} disabled={!isCoach || validatingCycle}
                />
              </Box>
              <Box flex="1 1 170px" minW={0}>
                <Text as="label" htmlFor="builder-active-weeks" display="block" fontSize="sm" fontWeight="semibold" color={textMute} mb={1}>
                  {t("programBuilder.activeWeeks", "Durée active (semaines)")}
                </Text>
                <Input
                  id="builder-active-weeks"
                  type="number"
                  min={1}
                  max={52}
                  step={1}
                  value={programActiveWeeksInput}
                  onChange={(e) => {
                    const rawValue = e.target.value;
                    setProgramActiveWeeksInput(rawValue);
                    if (rawValue === "") return;
                    const nextWeeks = Number(rawValue);
                    if (!Number.isInteger(nextWeeks) || nextWeeks < 1 || nextWeeks > 52) return;
                    setProgramActiveWeeks(nextWeeks);
                    if (programDocRef) {
                      setIsSaved(false);
                      setActiveWeeksDirty(true);
                      localEditTimeRef.current = Date.now();
                      ignoreSnapsUntilRef.current = Date.now() + 1500;
                    } else {
                      markDirty();
                    }
                  }}
                  onBlur={() => {
                    const nextWeeks = sanitizeActiveWeeks(programActiveWeeksInput || programActiveWeeks);
                    setProgramActiveWeeks(nextWeeks);
                    setProgramActiveWeeksInput(String(nextWeeks));
                  }}
                  bg={cardBg}
                  borderRadius="full"
                  borderColor={border}
                  isDisabled={!isCoach}
                  h="44px"
                boxShadow="none"
                />
              </Box>
            </Flex>

            <Box display="grid" gridTemplateColumns="44px minmax(0, 1fr)" alignItems="center" columnGap={2}>
            <Tooltip label={t("programBuilder.header.settings")} hasArrow>
              <IconButton
                icon={<MdSettings style={{
                  transform: programSettingsOpen ? "rotate(90deg)" : "rotate(0deg)",
                  transition: reduceSettingsMotion ? "none" : programSettingsOpen ? "transform 760ms ease-in-out" : "transform 420ms ease",
                }} />}
                aria-label={t("programBuilder.header.settings")}
                aria-expanded={programSettingsOpen}
                aria-controls="builder-program-settings"
                variant={programSettingsOpen ? "solid" : "ghost"}
                colorScheme={programSettingsOpen ? "blue" : "gray"}
                boxSize="44px"
                borderRadius="full"
                onClick={() => setProgramSettingsOpen(open => !open)}
              />
            </Tooltip>
            <Collapse in={programSettingsOpen} animateOpacity
              transition={{
                enter: { duration: reduceSettingsMotion ? 0 : .76, ease: [.38, .08, .28, 1] },
                exit: { duration: reduceSettingsMotion ? 0 : .34 },
              }}
              style={{ gridColumn: "1 / -1", gridRow: 2 }}>
              <Box id="builder-program-settings" borderTop="1px solid" borderColor={border} mb={3}>
              <Box py={3}>
                <Box display="grid" gridTemplateColumns="repeat(auto-fit, minmax(min(100%, 180px), 1fr))" gap={2} mb={2}>
                  {[
                    { key: "weight", label: t("programBuilder.units.weight"), value: weightUnit, set: setWU, options: [["kg", t("units.kg")], ["lbs", t("units.lbs")]] },
                    { key: "speed", label: t("programBuilder.units.speed"), value: speedUnit, set: setSU, options: [["kmh", t("units.kmh")], ["mph", t("units.mph")]] },
                    { key: "distance", label: t("programBuilder.units.distance"), value: distanceUnit, set: setDU, options: [["m", "m"], ["mi", t("auto.ProgramBuilder.miles")]] },
                  ].map(group => (
                    <Flex key={group.key} minW={0} align="center" justify="space-between" gap={2}>
                      <Text id={`builder-unit-${group.key}`} fontSize="sm" fontWeight="semibold" color={textMute}>{group.label}</Text>
                      <SlidingChoices role="group" aria-labelledby={`builder-unit-${group.key}`}
                        p={0.5} bg={subBg} border="1px solid" borderColor={border} borderRadius="full"
                        options={group.options.map(([key, label]) => ({ key, label }))}
                        value={group.value} onChange={group.set} />
                    </Flex>
                  ))}
                </Box>
                <Flex align="center" gap={2} wrap="wrap" borderTop="1px solid" borderColor={border} pt={2}>
                {canChooseMode ? (
                  <ProgressionModeSelect
                    value={progressionMode}
                    onChange={(mode) => {
                      if (!canChooseMode) return;
                      setAutoProgressionEnabled(mode === "auto");
                      setProgramOptions((previous) => ({ ...previous, progressionMode: mode }));
                      markDirty();
                    }}
                  />
                ) : (
                  <HStack spacing={2} minH="44px">
                    <Text fontSize="sm" fontWeight="semibold" color={textMute}>
                      {t("programBuilder.autoProgression.label", "Progression auto")}
                    </Text>
                    <Switch
                      aria-label={t("programBuilder.autoProgression.label")}
                      isChecked={!!autoProgressionEnabled}
                      onChange={(e) => {
                        setAutoProgressionEnabled(e.target.checked);
                        markDirty();
                      }}
                      isDisabled={!isCoach}
                    />
                  </HStack>
                )}

                {(autoProgressionEnabled || (canChooseMode && progressionMode === "assisted")) && (
                    <SlidingChoices gap={1} wrap="wrap" marginInlineStart="auto"
                      options={progressionStrategyOptions} value={progressionStrategy} disabled={!isCoach}
                      onChange={key => {
                        setProgressionStrategy(key);
                        markDirty();
                      }}>
                      <Badge colorScheme="gray" borderRadius="full">
                        {isAssignedClientProgram
                          ? t("programBuilder.progression.assignedMode", "client")
                          : t("programBuilder.progression.templateMode", "modèle")}
                      </Badge>
                      <Tooltip label={t("programBuilder.progression.viewImpact", "Voir l'impact")}>
                        <IconButton
                          aria-label={t("programBuilder.progression.viewImpact", "Voir l'impact")}
                          icon={<InfoOutlineIcon />}
                          size="sm" boxSize="44px"
                          variant="ghost"
                          borderRadius="full"
                          onClick={autoProgressionImpactModal.onOpen}
                        />
                      </Tooltip>
                    </SlidingChoices>
                )}
                </Flex>
              </Box>

              </Box>
            </Collapse>
            <Flex gridColumn={programSettingsOpen ? "1 / -1" : "2"} gridRow={programSettingsOpen ? 3 : 1} align="center" justify="flex-end" gap={3} wrap="wrap">


              <Flex gap={2} wrap="wrap" marginInlineStart="auto" maxW="100%">
              {isCoach && preparedClientId && !preparedAlreadyValidated && !isAssignedClientProgram && <Button colorScheme="blue" onClick={validateForPreparedClient} isLoading={validatingCycle} isDisabled={saving || assignmentBusyRef.current} size={ctaSize} borderRadius="full" whiteSpace="normal">{validationText[0]}</Button>}
              {isCoach && programId && !isAssignedClientProgram && !preparedClientId && (
                <Button variant="outline" onClick={() => openPublicationDialog('assign')} isDisabled={saving || publishingProgram || assigningProgram} minH="44px" borderRadius="full" whiteSpace="normal">
                  {publicationText.assign}
                </Button>
              )}
              {isCoach && (
                <Button
                  data-tour="builder-save"
                  variant={preparedClientId && !preparedAlreadyValidated && !isAssignedClientProgram ? "outline" : "solid"}
                  colorScheme={preparedClientId && !preparedAlreadyValidated && !isAssignedClientProgram ? "gray" : "blue"}
                  onClick={() => !programId && !clientId ? openPublicationDialog('library') : saveProgramme()}
                  isLoading={saving}
                  size={ctaSize}
                  px={ctaPx}
                  borderRadius="full"
                  whiteSpace="normal"
                  height="auto"
                  minH="44px"
                  py={2}
                  maxW="100%"
                  boxShadow="none"
                >
                  {preparedClientId && !preparedAlreadyValidated && !isAssignedClientProgram ? validationText[1] : ctaLabel}
                </Button>
              )}
              </Flex>
            </Flex>
            </Box>
          </Box>

          <Box data-tour="builder-sessions" position="relative" borderBottom="1px solid" borderColor={border} pb={2} minW={0}>
          <DragDropContext onBeforeCapture={beforeDrag} onDragEnd={onDragEndSessions}>
            <Droppable droppableId="sessions" direction="horizontal">
              {(provided) => (
                <HStack
                  ref={node => {
                    provided.innerRef(node);
                    strip.current = node;
                  }}
                  {...provided.droppableProps}
                  spacing={2}
                  wrap="nowrap"
                  overflowX="auto"
                  isolation="isolate"
                  sx={{ scrollbarWidth: "thin" }}
                  px={1}
                  py={2}
                  align="stretch"
                >
                  {sessions.map((s, i) => (
                    <Draggable key={i} draggableId={`sess-${i}`} index={i}>
                      {(prov, snapshot) => (
                        <Tag
                          data-session-tag=""
                          data-builder-lift={snapshot.isDragging && !snapshot.isDropAnimating ? "session" : undefined}
                          position="relative"
                          aria-pressed={i === activeTab}
                          ref={prov.innerRef}
                          {...prov.draggableProps}
                          {...prov.dragHandleProps}
                          size="sm"
                          variant="subtle"
                          colorScheme="gray"
                          flexShrink={0}
                          cursor="pointer"
                          onClick={event => {
                            if (!event.defaultPrevented) selectSession(i);
                          }}
                          onKeyDown={event => {
                            if (event.key === "Enter" && event.target === event.currentTarget && !snapshot.isDragging) {
                              selectSession(i);
                            }
                          }}
                          bg={cardBg}
                          color="inherit"
                          overflow="visible"
                          maxW="100%"
                          minH="44px"
                          px={3}
                          borderRadius="full"
                          border="1px solid"
                          borderColor={i === activeTab ? "transparent" : border}
                          boxShadow="none"
                          _hover={{
                            bg: i === activeTab ? subBg : hoverRow,
                          }}
                        >
                          {i === activeTab && (
                            <Box as="span" data-session-pill="" aria-hidden="true" pointerEvents="none"
                              position="absolute" inset="-1px" transformOrigin="left center" zIndex={1}
                              borderRadius="full" border="1px solid" borderColor="blue.400" bg={subBg} />
                          )}
                          <HStack spacing={1} maxW="100%" minW={0} position="relative" zIndex={2}>
                            {editIndex === i ? (
                              <Input
                                size="sm"
                                value={sessions[i].name}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  setSessions((prev) => {
                                    const next = [...prev];
                                    next[i] = { ...next[i], name: e.target.value };
                                    return next;
                                  });
                                  markDirty();
                                }}
                                onBlur={() => setEditIndex(null)}
                                onKeyDown={(e) => e.key === "Enter" && setEditIndex(null)}
                                enterKeyHint="done"
                                autoFocus
                                bg={sessionEditBg}
                                color={sessionEditColor}
                                _placeholder={{ color: sessionEditPlaceholder }}
                                borderColor={sessionEditBorder}
                                focusBorderColor={sessionEditBorder}
                                w={{ base: "220px", md: "260px" }}
                                minW={0}
                                maxW="40vw"
                                h={{ base: "44px", md: "32px" }}
                                fontSize={{ base: "16px", md: "sm" }}
                                borderRadius="md"
                              />
                            ) : (
                              <Text
                                onDoubleClick={() => isCoach && setEditIndex(i)}
                                minW={0}
                                maxW={{ base: "40vw", md: "240px" }}
                                isTruncated
                                fontWeight="semibold"
                              >
                                {s.name ||
                                  t("programBuilder.sessionN", "Séance {{n}}", {
                                    n: i + 1,
                                  })}
                              </Text>
                            )}
                            {isCoach && i === activeTab && editIndex !== i && (
                              <IconButton
                                size="sm"
                                boxSize="44px"
                                borderRadius="full"
                                icon={<EditIcon />}
                                variant="ghost"
                                color="inherit"
                                _hover={{ bg: hoverRow }}
                                aria-label={t(
                                  "programBuilder.aria.renameSession",
                                  "Renommer la séance"
                                )}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditIndex(i);
                                }}
                              />
                            )}
                            {isCoach && (
                              <IconButton
                                size="xs"
                                boxSize="44px"
                                borderRadius="full"
                                icon={<CloseIcon />}
                                variant="ghost"
                                color="inherit"
                                _hover={{ bg: hoverRow }}
                                aria-label={t(
                                  "programBuilder.aria.deleteSession",
                                  "Supprimer séance"
                                )}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  prepareRemoval(i);
                                  setSessions((prev) =>
                                    applyAutoSessionNumbering(
                                      prev.filter((_, idx) => idx !== i),
                                      t
                                    )
                                  );
                                  if (activeTab === i) {
                                    setExpandedIndex(null);
                                    setReplaceIndex?.(null);
                                    setActiveTab(0);
                                  } else if (activeTab > i) setActiveTab(activeTab - 1);
                                  markDirty();
                                }}
                              />
                            )}
                          </HStack>
                        </Tag>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                  {isCoach && (
                    <Button
                      data-session-add=""
                      size="sm"
                      minH="44px"
                      flexShrink={0}
                      onClick={() => {
                        setSessions((prev) =>
                          applyAutoSessionNumbering(
                            [
                              ...prev,
                              {
                                name: "",
                                useSections: true,
                                echauffement: [],
                                corps: [],
                                bonus: [],
                                retourCalme: [],
                              },
                            ],
                            t
                          )
                        );
                        markDirty();
                      }}
                      variant="ghost"
                      colorScheme="gray"
                      borderRadius="full"
                    >
                      {t("programBuilder.actions.add", "+ Ajouter")}
                    </Button>
                  )}
                </HStack>
              )}
            </Droppable>
          </DragDropContext>
          </Box>

          {sessions[activeTab] && (
            <Box ref={panel} mt={3} minW={0}>
              <HStack data-tour="builder-sections" justify="space-between" mb={2} wrap="wrap" gap={2}>
                <Text fontWeight="semibold" color={textMute}>
                  {t("programBuilder.totalTime", "Temps total")} : {totalTime}
                </Text>

                {isCoach && (
                  <Button
                    size="sm"
                    leftIcon={<MdContentCopy />}
                    onClick={event => {
                      const source = event.currentTarget.getBoundingClientRect();
                      const clone = structuredClone(sessions[activeTab]);
                      clone.name = "";
                      const regen = (arr = []) => arr.map((ex) => ({ ...ex, id: uid() }));
                      if (clone.useSections) {
                        sectionDefs.forEach(({ key }) => {
                          clone[key] = regen(clone[key] || []);
                        });
                      } else {
                        clone.exercises = regen(clone.exercises || []);
                      }
                      setSessions((prev) => applyAutoSessionNumbering([...prev, clone], t));
                      selectSession(sessions.length, { duplicate: true });
                      drop.current = { session: true, index: sessions.length, source, label: t("programBuilder.sessionN", "Séance {{n}}", { n: sessions.length + 1 }) };
                      markDirty();
                    }}
                    variant="ghost"
                    colorScheme="gray"
                    borderRadius="full"
                  >
                    {t("programBuilder.actions.duplicate", "Dupliquer")}
                  </Button>
                )}
              </HStack>

              {sessions[activeTab].useSections && (
                <HStack ref={sectionMotion.strip} spacing={2} mb={4} wrap="wrap" isolation="isolate">
                  {sectionDefs.map(({ key, labelKey }, index) => (
                    <Button
                      key={key}
                      size="sm"
                      minH="44px"
                      onClick={() => {
                        if (currentSection === key) return;
                        cancel();
                        sectionMotion.prepare(index);
                        setExpandedIndex(null);
                        setReplaceIndex?.(null);
                        setCurrentSection(key);
                      }}
                      variant="ghost"
                      colorScheme="gray"
                      aria-pressed={currentSection === key}
                      bg="transparent"
                      borderRadius="full"
                      px={4}
                      _hover={{ bg: hoverRow }}
                    >
                      {currentSection === key && (
                        <Box as="span" data-session-pill="" aria-hidden="true" pointerEvents="none"
                          position="absolute" inset={0} transformOrigin="left center" zIndex={1}
                          borderRadius="full" border="1px solid" borderColor={border} bg={subBg} />
                      )}
                      <Box as="span" position="relative" zIndex={2}>
                        {t(labelKey)} ({(sessions[activeTab][key] || []).length})
                      </Box>
                    </Button>
                  ))}
                </HStack>
              )}

              <StableExerciseList
                listRef={exerciseListRef}
                section={`${activeTab}:${currentSection}`}
                headerState={`${serverDraft.status}:${!!serverDraft.remote}:${isSaved && !activeWeeksDirty}:${saving || activeWeeksSaving}:${totalTime}`}
                onPointerDownCapture={event => { dragY.current = event.clientY; }}
              >
              <DragDropContext
                onBeforeCapture={({ mode }) => {
                  beforeDrag();
                  stopExerciseDragAutoScroll();
                  setManualScroll(mode === "FLUID");
                  if (mode === "FLUID" && exerciseListRef.current) {
                    stopScroll.current = startEdgeScroll(exerciseListRef.current, dragY.current);
                  }
                }}
                onDragEnd={handleDragEndExercises}
                autoScrollerOptions={{ disabled: manualScroll }}
              >
                <Droppable
                  droppableId={`ex-${activeTab}-${
                    sessions[activeTab].useSections ? currentSection : "flat"
                  }`}
                  getContainerForClone={() => document.body}
                  renderClone={(drProv, snapshot, rubric) =>
                    renderExerciseDraggable(visibleList[rubric.source.index], rubric.source.index, drProv, {
                      isClone: true,
                      isDragging: snapshot.isDragging,
                    })
                  }
                >
                  {(providedEx) => (
                    <VStack
                      ref={providedEx.innerRef}
                      {...providedEx.droppableProps}
                      spacing={6}
                      w="100%"
                      maxW="100%"
                      align="stretch"
                    >
                      {visibleList.map((ex, eIdx) => (
                        <Draggable key={ex.id} draggableId={ex.id} index={eIdx}>
                          {(drProv) => renderExerciseDraggable(ex, eIdx, drProv)}
                        </Draggable>
                      ))}
                      {providedEx.placeholder}
                    </VStack>
                  )}
                </Droppable>
              </DragDropContext>
              </StableExerciseList>
            </Box>
          )}

          <Modal
            motionPreset="none"
            isOpen={autoProgressionImpactModal.isOpen}
            onClose={autoProgressionImpactModal.onClose}
            isCentered
            size="md"
          >
            <ModalOverlay />
            <BuilderModalContent borderRadius="xl" bg={cardBg} maxW={{ base: "calc(100vw - 24px)", md: "520px" }}>
              <ModalHeader pb={2} fontSize="lg">
                {t("programBuilder.progression.impactTitle", "Impact de la progression auto")}
              </ModalHeader>
              <ModalCloseButton />
              <ModalBody pt={0}>
                <VStack align="stretch" spacing={3}>
                  <Box p={3} border="1px solid" borderColor={border} borderRadius="lg" bg={subBg}>
                    <HStack justify="space-between" align="center" spacing={3}>
                      <Box minW={0}>
                        <Text fontSize="xs" fontWeight="600" color={textMute} textTransform="uppercase">
                          {t("programBuilder.progression.selectedMode", "Mode sélectionné")}
                        </Text>
                        <Text fontWeight="600" noOfLines={1}>{selectedProgressionStrategy?.label}</Text>
                        <Text color={textMute} fontSize="sm" noOfLines={2}>
                          {selectedProgressionStrategy?.detail}
                        </Text>
                      </Box>
                      <Badge borderRadius="full" colorScheme={isAssignedClientProgram ? "green" : "gray"} flexShrink={0}>
                        {isAssignedClientProgram
                          ? t("programBuilder.progression.assignedMode", "client")
                          : t("programBuilder.progression.templateMode", "modèle")}
                      </Badge>
                    </HStack>
                  </Box>

                  <Box p={3} border="1px solid" borderColor={border} borderRadius="lg">
                    <HStack justify="space-between" mb={2}>
                      <Text fontSize="sm" fontWeight="600">
                        {t("programBuilder.progression.weekPreview", "Aperçu par semaines")}
                      </Text>
                      <Badge borderRadius="full" colorScheme="purple">
                        {programActiveWeeks} {t("programBuilder.progression.weeks", "sem.")}
                      </Badge>
                    </HStack>
                    <Flex gap={2} overflowX="auto" pb={1}>
                      {compactProgressionWeeks.map((week) => (
                        <Box
                          key={`${week.week}-${week.phase}`}
                          flex="0 0 86px"
                          p={2}
                          border="1px solid"
                          borderColor={border}
                          borderRadius="md"
                          bg={week.phase === "deload" ? progressionDeloadBg : "transparent"}
                        >
                          <Text fontSize="xs" color={textMute} fontWeight="600">
                            S{week.week}
                          </Text>
                          <Text fontSize="xs" fontWeight="600" noOfLines={1}>
                            {progressionPhaseLabels[week.phase] || week.phase}
                          </Text>
                          <Badge mt={1} borderRadius="full" colorScheme={week.loadDeltaPct < 0 ? "green" : "blue"}>
                            {formatDeltaPct(week.loadDeltaPct)}
                          </Badge>
                        </Box>
                      ))}
                      {hiddenProgressionWeeksCount > 0 && (
                        <Box
                          flex="0 0 74px"
                          p={2}
                          border="1px dashed"
                          borderColor={border}
                          borderRadius="md"
                          display="grid"
                          placeItems="center"
                        >
                          <Text fontSize="xs" fontWeight="600" color={textMute}>
                            +{hiddenProgressionWeeksCount}
                          </Text>
                        </Box>
                      )}
                    </Flex>
                  </Box>

                  <Box p={3} border="1px solid" borderColor={border} borderRadius="lg">
                    <Text fontSize="xs" fontWeight="600" color={textMute} textTransform="uppercase">
                      {t("programBuilder.progression.exampleTitle", "Exemple concret")}
                    </Text>
                    <HStack mt={2} spacing={2} wrap="wrap">
                      <Badge borderRadius="full">{t("programBuilder.progression.planned", "prévu")} 5 min</Badge>
                      <Badge borderRadius="full" colorScheme="orange">{t("programBuilder.progression.real", "réel")} 7 min</Badge>
                      <Badge borderRadius="full" colorScheme="red">{t("programBuilder.progression.rating", "note")} 5/5</Badge>
                      <Badge borderRadius="full" colorScheme="green">charge -5%</Badge>
                    </HStack>
                    <Text mt={2} fontSize="sm" color={textMute}>
                      {t(
                        "programBuilder.progression.exampleTextShort",
                        "BYL cible cet exercice en priorité et propose une baisse légère pour la prochaine séance."
                      )}
                    </Text>
                  </Box>
                </VStack>
              </ModalBody>
              <ModalFooter pt={2}>
                <Button size="sm" onClick={autoProgressionImpactModal.onClose}>
                  {t("common.close", "Fermer")}
                </Button>
              </ModalFooter>
            </BuilderModalContent>
          </Modal>

          <Modal motionPreset="none" isOpen={assignModal.isOpen} onClose={closePublicationDialog} closeOnOverlayClick={!publishingProgram} closeOnEsc={!publishingProgram} isCentered size="lg" scrollBehavior="inside">
            <ModalOverlay />
            <BuilderModalContent borderRadius="xl" bg={cardBg} mx={3}>
              <ModalHeader>{!programId || createdForPublication ? publicationText.title : publicationText.existingTitle}</ModalHeader>
              <ModalCloseButton isDisabled={publishingProgram} />
              <ModalBody>
                {!programId && (
                  <RadioGroup value={publicationMode} onChange={mode => { pendingContextClientRef.current = null; setPublicationMode(mode); }} mb={4} isDisabled={publishingProgram}>
                    <VStack align="stretch" spacing={3}>
                      <Box border="1px solid" borderColor={border} borderRadius="lg" p={3}>
                        <Radio value="library" isDisabled={publishingProgram}>{publicationText.library}</Radio>
                        <Text fontSize="sm" color={textMute} mt={1}>{publicationText.libraryHelp}</Text>
                      </Box>
                      <Box border="1px solid" borderColor={border} borderRadius="lg" p={3}>
                        <Radio value="assign" isDisabled={publishingProgram}>{publicationText.assignChoice}</Radio>
                        <Text fontSize="sm" color={textMute} mt={1}>{publicationText.assignHelp}</Text>
                      </Box>
                    </VStack>
                  </RadioGroup>
                )}
                {createdForPublication && <Text role="status" mb={3}>{publicationText.savedPending}</Text>}
                {publicationMode === 'assign' && <>
                  <FormControl mb={3} isDisabled={publishingProgram}>
                    <FormLabel>{publicationText.client}</FormLabel>
                    <Input placeholder={publicationText.search} value={searchTerm} onChange={e => { pendingContextClientRef.current = null; setSearchTerm(e.target.value); }} bg={cardBg} borderColor={border} />
                  </FormControl>
                  {loadingClients ? <Spinner /> : clientsLoadError ? <Box role="alert"><Text>{publicationText.loadFailed}</Text><Button variant="outline" onClick={loadAssignableClients} isDisabled={publishingProgram}>{publicationText.reload}</Button></Box> : (
                    <List maxH="200px" overflowY="auto" aria-label={publicationText.client}>
                      {filtered.map(({ client: c, label }) => <ListItem key={c.id}>
                        <Button w="full" minH="44px" h="auto" py={2} justifyContent="flex-start"
                          textAlign="start" whiteSpace="normal" variant="ghost" borderRadius="md"
                          color="actionInk" _hover={{ bg: hoverRow }} aria-pressed={selectedClient?.id === c.id}
                          bg={selectedClient?.id === c.id ? "actionTint" : undefined} isDisabled={publishingProgram}
                          onClick={() => {
                            pendingContextClientRef.current = null;
                            if (selectedClient?.id !== c.id) setAssignmentPlacement('separate');
                            setSelectedClient(c);
                          }}>
                          <Text as="span" minW={0} overflowWrap="anywhere" lineHeight="short">{label}</Text>
                        </Button>
                      </ListItem>)}
                      {!filtered.length && <Text>{t("programBuilder.modals.noClient", "Aucun client trouvé.")}</Text>}
                    </List>
                  )}
                  <Button mt={2} leftIcon={<MdPersonAdd />} variant="ghost" onClick={addClientModal.onOpen} isDisabled={publishingProgram} minH="44px">{t("programBuilder.modals.addClient", "Ajouter un client")}</Button>
                  {selectedClient && <Box mt={3} p={3} borderRadius="lg" bg="actionTint">
                    <Text fontWeight="600" overflowWrap="anywhere">
                      {publicationText.selected} : {builderClientLabel(selectedClient) || t("coachNutritionJournal.notProvided")}
                    </Text>
                    <AssignmentPlacement clientId={selectedClient.id} client={selectedClient} value={assignmentPlacement} onChange={setAssignmentPlacement} disabled={publishingProgram} />
                  </Box>}
                  {programId && (hasModifications || activeWeeksDirty) && <Text mt={3}>{publicationText.saveFirst}</Text>}
                </>}
                {publicationError && <Text role="alert" mt={3}>{publicationError}</Text>}
              </ModalBody>
              <ModalFooter gap={3} flexDirection={{ base: 'column', sm: 'row' }} alignItems="stretch">
                <Button variant="outline" onClick={closePublicationDialog} isDisabled={publishingProgram} minH="44px" whiteSpace="normal" h="auto" py={2}>{createdForPublication ? publicationText.finish : publicationText.cancel}</Button>
                <Button flex="1" variant="programPrimary" onClick={submitPublication} isLoading={publishingProgram} isDisabled={publicationMode === 'assign' && (!selectedClient || loadingClients || clientsLoadError)} minH="44px" whiteSpace="normal" h="auto" py={2}>
                  {publicationMode === 'library' ? publicationText.saveLibrary : createdForPublication && !hasModifications && !activeWeeksDirty ? publicationText.retry : !programId || hasModifications || activeWeeksDirty ? publicationText.saveAssign : publicationText.assign}
                </Button>
              </ModalFooter>
            </BuilderModalContent>
          </Modal>

          <Modal motionPreset="none" isOpen={draftDialog.isOpen} onClose={draftDialog.onClose} isCentered>
            <ModalOverlay />
            <BuilderModalContent mx={3} bg={cardBg} borderRadius="22px">
              <ModalHeader>{controlsCopy.draft}</ModalHeader>
              <ModalCloseButton aria-label={controlsCopy.close} />
              <ModalBody><Text>{controlsCopy.draftHelp}</Text></ModalBody>
              <ModalFooter gap={3} flexWrap="wrap">
                <Button variant="outline" minH="44px" onClick={draftDialog.onClose}>{controlsCopy.close}</Button>
                <Button minH="44px" bg="action" color="white" _hover={{bg:'actionHover'}} isDisabled={!serverDraft.remote}
                  onClick={() => { serverDraft.restore(); draftDialog.onClose(); }}>{controlsCopy.resume}</Button>
              </ModalFooter>
            </BuilderModalContent>
          </Modal>

          <Modal
            motionPreset="none"
            isOpen={addClientModal.isOpen}
            onClose={closeAddClientModal}
            isCentered
          >
            <ModalOverlay />
            <BuilderModalContent borderRadius="xl" bg={cardBg}>
              <ModalHeader>{t("programBuilder.modals.newClient", "Nouveau client")}</ModalHeader>
              <ModalCloseButton />
              <ModalBody>
                <ClientCreation onClose={closeAddClientModal} />
              </ModalBody>
            </BuilderModalContent>
          </Modal>
        </Box>
      </Flex>
    </Box>
  );
}
