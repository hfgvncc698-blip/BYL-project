// src/pages/StatisticsPageCoach.jsx
import React, { useEffect, useState, useMemo } from "react";
import { useInView } from "framer-motion";
import { DashboardCount } from "../components/dashboard/DashboardMotion";
import { collection, getDocs, getCountFromServer, query, where, limit } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { db } from "../firebaseConfig";
import { useAuth } from "../AuthContext";
import {
  Box,
  SimpleGrid,
  VStack,
  HStack,
  Icon,
  Text,
  Badge,
  Tooltip,
  Divider,
  Progress,
  Wrap,
  WrapItem,
  Button,
} from "@chakra-ui/react";
import {
  MdPeople,
  MdCheckCircle,
  MdOutlinePauseCircle,
  MdInsights,
  MdFitnessCenter,
  MdTrendingUp,
  MdCalendarMonth,
  MdArrowForward,
  MdOutlineLink,
  MdOutlineNoteAlt,
  MdOutlineRestaurantMenu,
} from "react-icons/md";
import { useTranslation } from "react-i18next";
import AppLoading from "../components/ui/AppLoading";
import { AppMetricTile, AppSectionHeader, AppSurface } from "../components/ui/AppPrimitives.jsx";
import { useAppTheme } from "../styles/appTheme";
import { hasPlanModule } from "../utils/proPlanAccess";
import { restorePageDataCacheEntry, runLimited, writePageDataCache } from "../utils/pageDataCache";
import { createDashboardReadPool } from "../utils/coachDashboardLoading";
import PageBackButton from "../components/ui/PageBackButton";
import PageLoadingStatus from "../components/ui/PageLoadingStatus";
import { usePageLoading } from "../hooks/usePageLoading";
import { isSessionValidatedRecord } from "../utils/sessionCompletion";

const COACH_STATS_CACHE_TTL_MS = 10 * 60 * 1000;

/* ---------------- helpers: dates & sessions ---------------- */
function getDoneDate(s) {
  if (s?.dateEffectuee?.toDate) return s.dateEffectuee.toDate();
  if (s?.playedAt?.toDate) return s.playedAt.toDate();
  if (s?.completedAt?.toDate) return s.completedAt.toDate();
  if (s?.timestamp?.toDate) return s.timestamp.toDate();
  if (s?.date?.toDate) return s.date.toDate();
  if (s?.date) return new Date(s.date);
  return null;
}

const toMillis = (ts) =>
  ts?.toDate
    ? ts.toDate().getTime()
    : ts?.seconds
    ? Number(ts.seconds) * 1000
    : typeof ts === "number"
    ? ts > 1e12
      ? ts
      : ts * 1000
    : ts instanceof Date
    ? ts.getTime()
    : typeof ts === "string"
    ? Date.parse(ts) || 0
    : 0;

function daysBetween(a, b) {
  const ms = Math.abs((a?.getTime?.() || 0) - (b?.getTime?.() || 0));
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function formatDateShort(d, locale) {
  if (!d) return "—";
  try {
    return d.toLocaleDateString(locale, { year: "numeric", month: "short", day: "2-digit" });
  } catch {
    return "—";
  }
}

const DAYS_ACTIVE_CUTOFF = 30;

const hasSharedNutritionSections = (assessment) => {
  const sections = assessment?.clientShare?.sections || {};
  return !!assessment?.clientShare?.enabled && Object.values(sections).some(Boolean);
};

const isNutritionDraft = (assessment) => {
  if (hasSharedNutritionSections(assessment)) return false;
  if (assessment?.status === "final" || assessment?.validated || assessment?.inputs?.nutritionValidated) return false;
  return true;
};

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

/* ---------------- normalization des objectifs ---------------- */
const OBJECTIVE_ALIASES = {
  weight_loss: ["weight_loss", "weight loss", "perte de poids", "perte_de_poids", "minceur", "fat loss", "fat_loss"],
  get_in_shape: ["get_in_shape", "get in shape", "remise en forme", "remise_en_forme", "fitness", "shape"],
  muscle_gain: ["muscle_gain", "muscle gain", "prise de masse", "prise_de_masse", "bulk", "gains"],
  endurance: ["endurance", "cardio", "stamina"],
  strength: ["strength", "force", "strong"],
  hypertrophy: ["hypertrophy", "hypertrophie"],
  mobility: ["mobility", "mobilité", "mobilite", "flexibility", "souplesse"],
  rehab: ["rehab", "réhabilitation", "rehabilitation", "reeducation", "rééducation", "physio"],
  performance: ["performance", "sport performance", "perf"],
  health: ["health", "santé", "sante", "wellness"],
};

function normalizeObjective(raw) {
  const s = String(raw ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

  if (!s || ["unknown", "unspecified", "none", "not set", "not_set", "na", "n/a", "-", "null"].includes(s)) {
    return "unknown";
  }
  for (const [key, variants] of Object.entries(OBJECTIVE_ALIASES)) {
    if (variants.some((v) => s === v)) return key;
  }
  if (OBJECTIVE_ALIASES[raw]) return raw;
  return "unknown";
}

/* ---------------- i18n labels objectifs ---------------- */
function objectiveLabel(key, t) {
  const map = {
    weight_loss: t("stats.objectives.weight_loss", "Perte de poids"),
    get_in_shape: t("stats.objectives.get_in_shape", "Remise en forme"),
    muscle_gain: t("stats.objectives.muscle_gain", "Prise de masse"),
    endurance: t("stats.objectives.endurance", "Endurance"),
    strength: t("stats.objectives.strength", "Force"),
    hypertrophy: t("stats.objectives.hypertrophy", "Hypertrophie"),
    mobility: t("stats.objectives.mobility", "Mobilité"),
    rehab: t("stats.objectives.rehab", "Réhabilitation"),
    performance: t("stats.objectives.performance", "Performance"),
    health: t("stats.objectives.health", "Santé"),
    unknown: t("stats.objectives.unknown", "Non spécifié"),
  };
  return map[key] ?? map.unknown;
}

/* ---------------- UI atoms ---------------- */
function Card({ children, onClick, glow, ...props }) {
  const theme = useAppTheme();
  return (
    <AppSurface
      position="relative"
      overflow="hidden"
      p={{ base: 4, md: 5 }}
      minW={0}
      _hover={onClick ? { borderColor: theme.borderStrong } : undefined}
      transition="border-color .15s ease"
      cursor={onClick ? "pointer" : "default"}
      data-glow={glow}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (event) => {
        if (event.target === event.currentTarget && ["Enter", " "].includes(event.key)) {
          event.preventDefault();
          onClick(event);
        }
      } : undefined}
      onClick={onClick}
      {...props}
    >
      <Box position="relative">{children}</Box>
    </AppSurface>
  );
}

// Sections below the fold start once, when reached, even on a long mobile page.
function useStatEntrance() {
  const ref = React.useRef(null);
  const visible = useInView(ref, { once: true, initial: typeof IntersectionObserver === "undefined" });
  return [ref, visible];
}

function StatCount({ value }) {
  const [ref, visible] = useStatEntrance();
  return (
    <Box as="span" ref={ref} sx={{
      "@media (prefers-reduced-motion: no-preference)": { opacity: visible ? 1 : 0 },
    }}>
      {visible ? <DashboardCount key={value} value={value} /> : value}
    </Box>
  );
}

function TotalCount({ value, t }) {
  const label = t("stats.totalCount", "{{count}} total", { count: value });
  const index = label.indexOf(String(value));
  if (index < 0) return label;
  return <>{label.slice(0, index)}<StatCount value={value} />{label.slice(index + String(value).length)}</>;
}

function StatProgress(props) {
  const [ref, visible] = useStatEntrance();
  return (
    <Progress
      ref={ref}
      className={visible ? "byl-progress" : undefined}
      sx={{ "@media (prefers-reduced-motion: no-preference)": {
        "& > [role=progressbar]": { opacity: visible ? 1 : 0 },
      } }}
      {...props}
    />
  );
}

function StatTile({ icon, label, value, accent = "blue.500", glow, onClick, hint }) {
  return (
    <AppMetricTile
      icon={icon}
      title={label}
      subtitle={hint}
      value={value == null
        ? <Box as="span" aria-busy="true" display="inline-block" w="2.5em" h="0.8em" borderRadius="md" bg="blackAlpha.200" _dark={{ bg: "whiteAlpha.200" }} />
        : <StatCount value={value} />}
      accent={accent}
      onOpen={onClick}
      data-glow={glow}
      minW={0}
      minH="156px"
      sx={{
        "& p": {
          display: "block",
          WebkitLineClamp: "unset",
          WebkitBoxOrient: "unset",
          overflow: "visible",
          overflowWrap: "anywhere",
          whiteSpace: "normal",
        },
      }}
    />
  );
}

/* Mini bar (sessions par mois) */
function MiniBars({ data, monthTooltip }) {
  const theme = useAppTheme();
  const [ref, visible] = useStatEntrance();
  const max = useMemo(() => Math.max(1, ...data.map((d) => d.count || 0)), [data]);
  return (
    <HStack ref={ref} spacing={3} align="end" w="full">
      {data.map((d, index) => (
        <VStack key={d.label} spacing={1} flex="1" minW={0}>
          <Text fontSize="sm" fontWeight="semibold">
            <StatCount value={d.count} />
          </Text>
          <Tooltip hasArrow label={monthTooltip(d.label, d.count)}>
            <Box h="100px" w="100%" bg={theme.surfaceSoft} borderRadius="lg" overflow="hidden" position="relative">
              <Box
                position="absolute"
                bottom="0"
                left="0"
                w="100%"
                h={`${(d.count / max) * 100 || 0}%`}
                bg={theme.primary}
                sx={{
                  "@media (prefers-reduced-motion: no-preference)": {
                    "@keyframes bylMonthRise": { from: { transform: "scaleY(0)" } },
                    transformOrigin: "bottom",
                    animation: "bylMonthRise 500ms ease-out backwards",
                    animationPlayState: visible ? "running" : "paused",
                    animationDelay: `${index * 80}ms`,
                    "&:dir(rtl)": { animationDelay: `${(data.length - index - 1) * 80}ms` },
                  },
                }}
              />
            </Box>
          </Tooltip>
          <Text fontSize="xs" color={theme.mutedText} textAlign="center" minH="3em" lineHeight="1.5" overflowWrap="anywhere">
            {d.label}
          </Text>
        </VStack>
      ))}
    </HStack>
  );
}

/* Carte client actifs (même logique CoachDashboard: _lastInteractionMs) */
function ActiveClientCard({ client, locale, t, onOpen }) {
  const theme = useAppTheme();
  const lastMs = Number(client?._clientListActivityMs || client?._lastInteractionMs || 0);
  const last = lastMs > 0 ? new Date(lastMs) : null;
  const now = new Date();
  const days = last ? daysBetween(now, last) : null;

  const name =
    client?.displayName ||
    [client?.prenom, client?.nom].filter(Boolean).join(" ").trim() ||
    client?.name ||
    client?.email ||
    t("stats.client.unnamed", "Client");

  const objKey = normalizeObjective(client?.objectifs);
  const objLabel = objectiveLabel(objKey, t);

  const activityPct = last ? Math.max(0, Math.min(100, Math.round(((30 - Math.min(30, days)) / 30) * 100))) : 0;

  return (
    <Box
      {...theme.tileProps}
      position="relative"
      overflow="hidden"
      p={4}
      as="button"
      type="button"
      w="full"
      textAlign="start"
      _hover={{ borderColor: theme.borderStrong }}
      _focusVisible={{ outline: "2px solid", outlineColor: theme.primary, outlineOffset: "3px" }}
      transition="border-color .15s ease, background-color .15s ease"
      cursor="pointer"
      onClick={onOpen}
    >
      <HStack align="flex-start" spacing={3} position="relative">
        <Box
          bg={theme.surfaceSoft}
          color={theme.accentGreen}
          borderRadius="xl"
          p={2}
          display="inline-flex"
          alignItems="center"
          justifyContent="center"
          flexShrink={0}
        >
          <Icon as={MdCheckCircle} boxSize={5} />
        </Box>

        <VStack align="flex-start" spacing={1} flex={1} minW={0}>
          <HStack w="full" justify="space-between" flexWrap="wrap" align="start">
            <Text fontWeight="semibold" color={theme.textColor} overflowWrap="anywhere">
              {name}
            </Text>
            <Badge colorScheme="green" borderRadius="full">
              {t("stats.client.active", "Actif")}
            </Badge>
          </HStack>

          <Text fontSize="sm" color={theme.mutedText} overflowWrap="anywhere">
            {t("stats.client.lastInteraction", "Dernière interaction")} : {formatDateShort(last, locale)}
            {days != null ? ` · ${t("stats.client.daysAgo", "il y a {{n}}j", { n: days })}` : ""}
          </Text>

          <HStack spacing={2} pt={1} flexWrap="wrap">
            <Badge variant="subtle" borderRadius="full" px={2}>
              {objLabel}
            </Badge>
            {typeof client?.programCount === "number" && (
              <Badge variant="subtle" borderRadius="full" px={2} colorScheme="purple">
                {t("stats.client.programs", "{{n}} programme(s)", { n: client.programCount })}
              </Badge>
            )}
          </HStack>

          <Box w="full" pt={2}>
            <HStack justify="space-between" mb={1} flexWrap="wrap">
              <Text fontSize="xs" color={theme.mutedText}>
                {t("stats.client.activity30", "Activité (30j)")}
              </Text>
              <Text fontSize="xs" color={theme.mutedText}>
                <StatCount value={activityPct} />%
              </Text>
            </HStack>
            <StatProgress aria-label={t("stats.client.activity30", "Activité (30j)")} value={activityPct} borderRadius="full" size="sm" colorScheme="green" />
          </Box>
        </VStack>

        <Box color={theme.mutedText} pt={1}>
          <Icon as={MdArrowForward} />
        </Box>
      </HStack>
    </Box>
  );
}

/* ---------------- Page ---------------- */
export default function StatisticsPageCoach() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation("common");
  if (!user?.uid) return <AppLoading label={t("common.loading", "Chargement...")} />;

  const locale = (i18n.language || "fr").toLowerCase().startsWith("en") ? "en-GB" : "fr-FR";
  const hasNutritionAccess = hasPlanModule(user, "nutrition");
  const hasSportAccess = hasPlanModule(user, "sport");
  const nutritionOnlyStats = hasNutritionAccess && !hasSportAccess;
  const cacheKey = `byl:coach-stats:v1:${user.uid}:${locale}:${hasNutritionAccess ? (nutritionOnlyStats ? "nutrition-only" : "nutrition") : "sport"}`;
  return (
    <CoachStats key={cacheKey} cacheKey={cacheKey} user={user} locale={locale}
      hasNutritionAccess={hasNutritionAccess} nutritionOnlyStats={nutritionOnlyStats} />
  );
}

function CoachStats({ cacheKey, user, locale, hasNutritionAccess, nutritionOnlyStats }) {
  const { begin: beginPageLoad, state: pageLoadState, fresh: forceFresh } = usePageLoading();
  const navigate = useNavigate();
  const { t } = useTranslation("common");
  const [stats, setStats] = useState({});
  const theme = useAppTheme();
  const { pageBg, textColor, mutedText, subtleText } = theme;
  const mixedStats = hasNutritionAccess && !nutritionOnlyStats;

  useEffect(() => {
    (async () => {
      const load = beginPageLoad();
      try {
        const programsCountResult = getCountFromServer(query(collection(db, "programmes"), where("createdBy", "==", user.uid), limit(500)))
          .then(snapshot => ({ count: snapshot.data().count }), error => ({ error }));
        // -----------------
        // 1) Clients du coach : même périmètre que la page Clients et le dashboard
        // -----------------
        const clientSnapsPromise = Promise.all([
          getDocs(query(collection(db, "clients"), where("createdBy", "==", user.uid), limit(500))),
          getDocs(query(collection(db, "clients"), where("coachId", "==", user.uid), limit(500))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "clients"), where("coachIds", "array-contains", user.uid), limit(500))).catch(() => ({ docs: [] })),
        ]);
        void clientSnapsPromise.catch(() => {});
        const cachedEntry = forceFresh ? null : await restorePageDataCacheEntry(cacheKey, { ttlMs: COACH_STATS_CACHE_TTL_MS });
        if (!load.current()) return;
        const cached = cachedEntry?.data;
        // A warm refresh replaces the complete snapshot atomically. Only a cold
        // load publishes independent results while the other reads are pending.
        if (cached) {
          setStats(cached);
          load.cache({ clients: cached.totalClients, programs: cached.totalPrograms });
        } else {
          setStats({});
          programsCountResult.then(({ count }) => {
            if (load.current() && count != null) setStats(prev => ({ ...prev, totalPrograms: count }));
          });
        }

        const readPool = createDashboardReadPool(24);
        // Check the context when queued reads start, not only when enqueued.
        const readDetail = ref => readPool.run(() => load.current() ? getDocs(ref) : { docs: [] });
        const clientSnaps = await clientSnapsPromise;
        if (!load.current()) return;
        const clientsById = new Map();
        clientSnaps.forEach((snap) => {
          snap.docs.forEach((d) => clientsById.set(d.id, { id: d.id, ...d.data() }));
        });
        const mergedClients = [...clientsById.values()];
        if (!cached) setStats(prev => ({ ...prev, totalClients: mergedClients.length }));

        // -----------------
        // 2) Enrichissement: programmes assignés + sessionsEffectuees + _lastInteractionMs (même logique)
        // -----------------
        const clientsWithMeta = await Promise.all(mergedClients.map(async (client) => {
            const subSnap = await readDetail(collection(db, "clients", client.id, "programmes"));
            if (!load.current()) return;

            let latestAssignMs = 0;

            const progsWithSessions = await Promise.all(
              subSnap.docs.map(async (d) => {
                const prog = d.data();

                const assignMs =
                  toMillis(prog.assignedAt) ||
                  toMillis(prog.dateAssignation) ||
                  toMillis(prog.dateAffectation) ||
                  toMillis(prog.createdAt) ||
                  0;

                if (assignMs > latestAssignMs) latestAssignMs = assignMs;

                const sessSnap = await readDetail(
                  collection(db, "clients", client.id, "programmes", d.id, "sessionsEffectuees")
                );
                const sessionsEffectuees = sessSnap.docs.map((docu) => ({ id: docu.id, ...docu.data() }));

                return { id: d.id, ...prog, sessionsEffectuees };
              })
            );

            let latestSessionMs = 0;
            progsWithSessions.forEach((p) => {
              (p.sessionsEffectuees || []).forEach((s) => {
                if (!isSessionValidatedRecord(s)) return;
                const doneDate = getDoneDate(s);
                const ms = doneDate?.getTime?.() || 0;
                if (ms > latestSessionMs) latestSessionMs = ms;
              });
            });

            const lastClientUpdate = Math.max(
              toMillis(client.updatedAt),
              toMillis(client.lastActivityAt),
              toMillis(client.createdAt)
            );

            const _lastInteractionMs = Math.max(latestSessionMs, latestAssignMs, lastClientUpdate);

            return {
              ...client,
              programmesAssignes: progsWithSessions,
              programCount: progsWithSessions.length,
              _lastInteractionMs,
              _clientListActivityMs: latestSessionMs,
            };
          }));
        if (!load.current()) return;

        clientsWithMeta.sort((a, b) => (b._lastInteractionMs || 0) - (a._lastInteractionMs || 0));

        // -----------------
        // 3) Stats clients actifs (30j) — même définition que /clients?filter=active
        // -----------------
        const totalC = clientsWithMeta.length;

        const activeCutoffMs = Date.now() - DAYS_ACTIVE_CUTOFF * 24 * 60 * 60 * 1000;

        const active30List = clientsWithMeta.filter((c) => {
          const ms = Number(c._clientListActivityMs || 0);
          return ms > 0 && ms >= activeCutoffMs;
        }).sort((a, b) => (b._clientListActivityMs || 0) - (a._clientListActivityMs || 0));

        const active30 = active30List.length;
        const inactive = Math.max(0, totalC - active30);

        // liste cartes
        const activeCards = active30List.map(client => ({ ...client, programmesAssignes: undefined }));

        // -----------------
        // 4) Répartition objectifs (on garde tes champs actuels)
        // -----------------
        const objDist = {};
        clientsWithMeta.forEach((c) => {
          const objKey = normalizeObjective(c.objectifs);
          objDist[objKey] = (objDist[objKey] || 0) + 1;
        });

        // Sessions par mois, sans nouvelle lecture.
        const now = new Date();
        const perMonth = {};
        const windowStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
        const windowEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const label = d.toLocaleString(locale, { month: "long", year: "numeric" });
          perMonth[label] = 0;
        }

        clientsWithMeta.forEach((c) => {
          (c.programmesAssignes || []).forEach((p) => {
            (p.sessionsEffectuees || []).forEach((s) => {
              if (!isSessionValidatedRecord(s)) return;
              const dt = getDoneDate(s);
              if (!dt) return;
              if (dt < windowStart || dt >= windowEnd) return;
              const label = dt.toLocaleString(locale, { month: "long", year: "numeric" });
              if (perMonth[label] !== undefined) perMonth[label] += 1;
            });
          });
        });

        const nextMonthlySessions = Object.entries(perMonth).map(([label, count]) => ({ label, count }));
        const sport = {
          totalClients: totalC,
          activeClients: active30,
          inactiveClients: inactive,
          retentionRate: totalC ? Math.round((active30 / totalC) * 100) : 0,
          objectivesDistribution: objDist,
          monthlySessions: nextMonthlySessions,
          activeClientList: activeCards,
        };
        if (!cached) setStats(prev => ({ ...prev, ...sport }));

        const nutritionClientIds = new Set();
        let nutritionAssessments = 0;
        let nutritionShared = 0;
        let nutritionDrafts = 0;
        let nutritionRecent = 0;
        const nutritionCutoffMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

        let nutritionError;
        if (hasNutritionAccess) {
          const nutritionClientsToInspect = clientsWithMeta.filter((client) => {
            const count = getNutritionCountHint(client);
            return nutritionOnlyStats || count == null || count > 0 || client?.hasNutritionFollowup || client?.nutritionFollowup;
          });
          await runLimited(
            nutritionClientsToInspect,
            async (client) => {
              if (!load.current()) return;
              try {
                const snap = await getDocs(collection(db, "clients", client.id, "nutrition_assessments"));
                if (!snap.size) return;
                nutritionClientIds.add(client.id);
                let clientRecent = false;
                snap.forEach((assessmentDoc) => {
                  const data = assessmentDoc.data() || {};
                  nutritionAssessments += 1;
                  if (hasSharedNutritionSections(data)) nutritionShared += 1;
                  if (isNutritionDraft(data)) nutritionDrafts += 1;
                  const lastMs = Math.max(
                    toMillis(data.sharedAt),
                    toMillis(data.updatedAt),
                    toMillis(data.createdAt),
                    toMillis(data.date),
                    0
                  );
                  if (lastMs >= nutritionCutoffMs) clientRecent = true;
                });
                if (clientRecent) nutritionRecent += 1;
              } catch (error) { nutritionError = error; }
            },
            12
          );
        }

        if (!load.current()) return;
        if (nutritionError) throw nutritionError;
        const nutritionStats = {
          patients: nutritionOnlyStats ? clientsWithMeta.length : nutritionClientIds.size,
          assessments: nutritionAssessments,
          shared: nutritionShared,
          drafts: nutritionDrafts,
          recent: nutritionRecent,
        };
        if (!cached && hasNutritionAccess) setStats(prev => ({ ...prev, nutritionStats }));

        const programsCount = await programsCountResult;
        if (!load.current()) return;
        if (programsCount.error) throw programsCount.error;
        const complete = { ...sport, totalPrograms: programsCount.count, nutritionStats };
        setStats(complete);
        writePageDataCache(cacheKey, complete);
        load.ready({ clients: totalC, programs: programsCount.count });
      } catch (e) {
        if (!load.current()) return;
        load.error();
        console.error(e);
      }
    })();
  }, [beginPageLoad, cacheKey, forceFresh, user.uid, locale, hasNutritionAccess, nutritionOnlyStats]);

  const failed = pageLoadState.status === "error" && !pageLoadState.hasCache;
  const unavailable = failed ? "—" : undefined;
  const {
    totalClients = unavailable, totalPrograms = unavailable, activeClients = unavailable,
    inactiveClients = unavailable, retentionRate, objectivesDistribution = {},
    monthlySessions = [], nutritionStats, activeClientList = [],
  } = stats;
  const activePreview = useMemo(() => activeClientList.slice(0, 8), [activeClientList]);
  const pendingSection = failed ? null : (
    <Box h="12rem" bg={theme.surfaceSoft} borderRadius="xl" aria-busy="true" />
  );

  const entries = Object.entries(objectivesDistribution).sort((a, b) => b[1] - a[1]);
  const hasKnown = entries.some(([k]) => k !== "unknown");
  const objectivesList = hasKnown ? entries.filter(([k]) => k !== "unknown") : entries;
  const totalObj = objectivesList.reduce((s, [, n]) => s + n, 0);
  const totalSessions6mo = monthlySessions.reduce((s, m) => s + (m.count || 0), 0);
  const headerBadge = nutritionOnlyStats ? "Nutrition" : mixedStats ? "Sport + nutrition" : t("coachStats.badge", "Coach");
  const headerSubtitle = nutritionOnlyStats
    ? "Une vue claire de vos patients, des bilans nutrition et des suivis à relancer."
    : mixedStats
      ? "Une vue claire de vos clients, patients, programmes sport et suivis nutrition."
      : t(
          "coachStats.subtitle",
          "Une vue claire de vos clients, de l'activité récente et des objectifs qui structurent votre coaching."
        );

  if (!Object.keys(stats).length && ["idle", "loading"].includes(pageLoadState.status)) return <AppLoading />;

  return (
    <Box data-tour-page="coach-stats" px={{ base: 4, md: 6 }} py={{ base: 5, md: 7 }} pb={{ base: 28, md: 8 }} bg={pageBg} color={textColor} minH="calc(100vh - 112px)">
      <PageLoadingStatus state={pageLoadState} />
      {failed && <Text role="status" py={2}>{t("coachStats.loadFailed", "Certaines statistiques sont indisponibles.")}</Text>}
      <VStack align="stretch" spacing={5} maxW="1180px" minW={0} mx="auto">
        <AppSurface p={{ base: 4, md: 5 }}>
          <HStack spacing={3} align="center" minW={0}>
            <PageBackButton fallbackTo="/coach-dashboard" label={t("common.back", "Retour")} />
            <AppSectionHeader
              title={t("coachStats.title", "Statistiques")}
              subtitle={headerSubtitle}
              headingAs="h1"
              minW={0}
              flex="1"
              action={<Badge borderRadius="full" px={3} whiteSpace="normal">{headerBadge}</Badge>}
            />
          </HStack>
        </AppSurface>

      {/* KPIs */}
      <SimpleGrid data-tour="coach-stats-kpis" columns={{ base: 1, md: 2, xl: 3 }} spacing={4}>
        <StatTile
          icon={MdPeople}
          label={nutritionOnlyStats ? "Total patients" : mixedStats ? "Total clients/patients" : t("stats.totalClients", "Total clients")}
          value={totalClients}
          accent={theme.accentBlue}
          glow="rgba(59, 130, 246, 0.14)"
          onClick={() => navigate("/clients")}
          hint={t("stats.hints.clients", "Click to see the client list")}
        />
        {!nutritionOnlyStats && (
          <StatTile
            icon={MdFitnessCenter}
            label={mixedStats ? "Programmes sport" : t("stats.totalPrograms", "Total programmes")}
            value={totalPrograms}
            accent="purple.300"
            glow="rgba(139, 92, 246, 0.14)"
            onClick={() => navigate("/programmes")}
            hint={t("stats.hints.programs", "Click to view programs")}
          />
        )}
        {hasNutritionAccess && (
          <StatTile
            icon={MdOutlineRestaurantMenu}
            label={t("dashboard.stats_nutrition_patients", "Patients nutrition")}
            value={nutritionStats?.patients ?? unavailable}
            accent="#14B8A6"
            glow="rgba(20, 184, 166, 0.14)"
            onClick={() => navigate(mixedStats ? "/clients?view=nutrition" : "/clients")}
          />
        )}
        {hasNutritionAccess && (
          <StatTile
            icon={MdOutlineNoteAlt}
            label={t("auto.StatisticsPageCoach.bilans_nutrition", "Bilans nutrition")}
            value={nutritionStats?.assessments ?? unavailable}
            accent={theme.accentGreen}
            glow="rgba(16, 185, 129, 0.14)"
            onClick={() => navigate("/nutrition-coach")}
          />
        )}
        {!nutritionOnlyStats && (
          <StatTile
            icon={MdCheckCircle}
            label={t("stats.activeClients30", "Clients actifs (30j)")}
            value={activeClients}
            accent={theme.accentGreen}
            glow="rgba(16, 185, 129, 0.14)"
            onClick={() => navigate("/clients?filter=active")}
          />
        )}
        {!nutritionOnlyStats && (
          <StatTile
            icon={MdOutlinePauseCircle}
            label={t("stats.inactiveClients", "Clients inactifs")}
            value={inactiveClients}
            accent="orange.300"
            glow="rgba(245, 158, 11, 0.14)"
            onClick={() => navigate("/clients?filter=inactive")}
          />
        )}
      </SimpleGrid>

      {hasNutritionAccess && (!nutritionStats ? pendingSection : (
        <Card glow="rgba(20, 184, 166, 0.12)">
          <AppSectionHeader
            mb={4}
            icon={MdOutlineRestaurantMenu}
            iconAccent="#14B8A6"
            title={t("nutrition.title", "Nutrition")}
            action={<HStack flexWrap="wrap" justify="flex-end">
              <Badge colorScheme="teal" borderRadius="full"><StatCount value={nutritionStats.assessments} /> {t("auto.ClubDashboard.bilan_s", "bilan(s)")}</Badge>
              <Button minH="44px" h="auto" py={2} whiteSpace="normal" variant="ghost" rightIcon={<MdArrowForward />} onClick={() => navigate("/nutrition-coach")}>{t("programs.open", "Ouvrir")}</Button>
            </HStack>}
          />
          <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing={4}>
            <StatTile
              icon={MdOutlineRestaurantMenu}
              label={t("auto.StatisticsPageCoach.patients_suivis", "Patients suivis")}
              value={nutritionStats.patients}
              accent="#14B8A6"
              glow="rgba(20, 184, 166, 0.12)"
              onClick={() => navigate(mixedStats ? "/clients?view=nutrition" : "/clients")}
            />
            <StatTile
              icon={MdOutlineLink}
              label={t("auto.StatisticsPageCoach.bilans_partages", "Bilans partagés")}
              value={nutritionStats.shared}
              accent={theme.accentGreen}
              glow="rgba(16, 185, 129, 0.12)"
              onClick={() => navigate("/nutrition-coach")}
            />
            <StatTile
              icon={MdOutlinePauseCircle}
              label={t("auto.StatisticsPageCoach.a_finaliser", "À finaliser")}
              value={nutritionStats.drafts}
              accent="orange.300"
              glow="rgba(245, 158, 11, 0.12)"
              onClick={() => navigate("/nutrition-coach")}
            />
          </SimpleGrid>
        </Card>
      ))}

      {!nutritionOnlyStats && (!stats.activeClientList ? pendingSection : <>
      {/* Clients actifs (liste) */}
      <Card data-tour="coach-stats-activity" glow="rgba(59, 130, 246, 0.1)">
        <AppSectionHeader
          mb={4}
          icon={MdPeople}
          iconAccent={theme.accentBlue}
          title={t("stats.activeClientsList.title", "Clients actifs (30 jours)")}
          action={<HStack flexWrap="wrap" justify="flex-end">
            <Badge colorScheme="green" borderRadius="full"><TotalCount value={activeClientList.length} t={t} /></Badge>
            <Button minH="44px" h="auto" py={2} whiteSpace="normal" variant="ghost" rightIcon={<MdArrowForward />} onClick={() => navigate("/clients?filter=active")}>{t("stats.activeClientsList.seeAll", "Voir tout")}</Button>
          </HStack>}
        />

        {activeClientList.length === 0 ? (
          <Text color={mutedText} fontSize="sm">
            {t("stats.activeClientsList.empty", "Aucun client actif sur les 30 derniers jours.")}
          </Text>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing={4}>
            {activePreview.map((c) => (
              <ActiveClientCard
                key={c.id}
                client={c}
                locale={locale}
                t={t}
                onOpen={() => navigate(`/clients/${c.id}`)}
              />
            ))}
          </SimpleGrid>
        )}
      </Card>

      {/* Rétention + sessions */}
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
        <Card glow="rgba(16, 185, 129, 0.12)">
          <AppSectionHeader
            mb={3}
            icon={MdTrendingUp}
            iconAccent={theme.accentGreen}
            title={t("coachStats.retention.title", "Taux de rétention (30j)")}
            action={<Badge colorScheme={retentionRate >= 60 ? "green" : "orange"}><StatCount value={retentionRate} />%</Badge>}
          />
          <StatProgress
            aria-label={t("coachStats.retention.title", "Taux de rétention (30j)")}
            value={retentionRate}
            borderRadius="full"
            size="lg"
            colorScheme={retentionRate >= 60 ? "green" : "orange"}
          />
          <Text mt={3} fontSize="sm" color={mutedText}>
            {t("stats.activeOutOfTotal", "{{active}} active out of {{total}} client(s).", {
              active: activeClients,
              total: totalClients,
            })}
          </Text>
        </Card>

        <Card glow="rgba(59, 130, 246, 0.12)">
          <AppSectionHeader
            mb={3}
            icon={MdCalendarMonth}
            iconAccent={theme.accentBlue}
            title={t("coachStats.sessionsPerMonth.title", "Sessions jouées / mois (6 derniers)")}
            action={<Badge borderRadius="full"><TotalCount value={totalSessions6mo} t={t} /></Badge>}
          />
          <MiniBars
            data={monthlySessions}
            monthTooltip={(label, count) =>
              t("stats.sessionsPerMonth.tooltip", "{{label}} · {{count}} séance(s)", {
                label,
                count,
              })
            }
          />
        </Card>
      </SimpleGrid>

      {/* Objectifs */}
      <Card glow="rgba(139, 92, 246, 0.12)">
        <AppSectionHeader
          mb={4}
          icon={MdInsights}
          iconAccent="purple.300"
          title={t(["stats.objectivesSplit", "stats.objectives.title", "Répartition des objectifs"])}
        />

        {objectivesList.length === 0 ? (
          <Text color={mutedText} fontSize="sm">
            {t(["stats.noObjectives", "stats.objectives.empty", "Pas encore de données d’objectifs."])}
          </Text>
        ) : (
          <>
            <Wrap spacing={3} mb={4}>
              {objectivesList.map(([obj, count]) => (
                <WrapItem key={obj}>
                  <Badge px={3} py={1} borderRadius="full" variant="subtle">
                    {objectiveLabel(obj, t)} • <StatCount value={count} />
                  </Badge>
                </WrapItem>
              ))}
            </Wrap>
            <Divider my={3} />
            <SimpleGrid columns={{ base: 1, md: 3, lg: 4 }} spacing={4}>
              {objectivesList.map(([obj, count]) => {
                const pct = totalObj ? Math.round((count / totalObj) * 100) : 0;
                return (
                  <Box key={obj} minW={0}>
                    <HStack justify="space-between" mb={1} flexWrap="wrap">
                      <Text fontSize="sm" color={mutedText}>
                        {objectiveLabel(obj, t)}
                      </Text>
                      <Text fontSize="sm" color={subtleText}>
                        <StatCount value={pct} />%
                      </Text>
                    </HStack>
                    <StatProgress aria-label={objectiveLabel(obj, t)} value={pct} borderRadius="full" />
                  </Box>
                );
              })}
            </SimpleGrid>
          </>
        )}
      </Card>
      </>)}
      </VStack>
    </Box>
  );
}
