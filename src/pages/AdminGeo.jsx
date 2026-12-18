import { DashboardCount } from "../components/dashboard/DashboardMotion";
import { localSessionStorage } from "../utils/privateStorage.js";
import { recordMetric } from '../utils/browserMetrics';
import LocalMapBackground from '../components/admin/LocalMapBackground';
// src/pages/AdminGeo.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Heading,
  SimpleGrid,
  Card,
  CardHeader,
  CardBody,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  HStack,
  Input,
  Tag,
  Text,
  Button,
  Progress,
  useToast,
  Switch,
  FormControl,
  FormLabel,
  Select,
  Stack,
  Badge,
  VStack,
  Icon,
  Alert,
  AlertIcon,
  useBreakpointValue,
} from "@chakra-ui/react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { LastOpeningDetails, useLastOpeningLocation } from "../components/admin/LastOpeningLocation";

// ====== Carte 2D (Leaflet)
import "leaflet/dist/leaflet.css";
import { MapContainer, CircleMarker, Circle, Popup, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { collection, doc, limit, orderBy } from "firebase/firestore";
import { geoGetDoc as getDoc, geoGetDocs as getDocs, geoQuery as query } from "../utils/firestoreMetrics.js";

import AppLoading from "../components/ui/AppLoading";
import { useAppTheme } from "../styles/appTheme";
import { MdArrowBack } from "react-icons/md";
import { getApiBase } from "../utils/apiBase";
import { getAuthHeaders } from "../utils/authHeaders";
import { useAuth } from "../AuthContext";
import { db } from "../firebase";
import i18n from "../i18n/index";
import { clusterGeoPoints, visitorVisitHistory, visitMapPoints, createGeoMapAutoFit, getGeoVisitorLoadBatch, isValidMapPoint } from "../utils/geoMapViewport";
import { getVisitLocationDisplay } from "../utils/geoVisitDisplay";

/* ------------------------------------ utils ------------------------------------ */
async function readJsonResponse(response) {
  const text = await response.text();
  if (!text) {
    if (response.status >= 500 && response.headers.get("content-type")?.includes("text/plain")) {
      return { error: "API locale indisponible : démarre le backend avec npm run dev:api." };
    }
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    if (response.status >= 500 && response.headers.get("content-type")?.includes("text/plain")) {
      return { error: "API locale indisponible : démarre le backend avec npm run dev:api." };
    }
    return { error: text };
  }
}

function fmtDay(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function lastNDays(n) {
  const out = [];
  const now = new Date();
  for (let i = 0; i < n; i += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    out.push(fmtDay(d));
  }
  return out;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toDate(value) {
  if (!value) return null;
  const date =
    typeof value.toDate === "function"
      ? value.toDate()
      : value instanceof Date
        ? value
        : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function toIso(value) {
  const date = toDate(value);
  return date ? date.toISOString() : null;
}

function formatDateTime(value) {
  const date = toDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getLocalPageviewDay() {
  try {
    return localSessionStorage.getItem("BYL_LAST_PAGEVIEW_DAY") || "";
  } catch {
    return "";
  }
}

function cleanText(value, max = 120, fallback = "") {
  const text = String(value || "").trim();
  return (text || fallback).slice(0, max);
}

function slug(value) {
  return String(value || "unknown")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "unknown";
}

function makeGeoId(country, city) {
  const safeCountry = cleanText(country, 2, "UN").toUpperCase();
  const safeCity = cleanText(city, 120, "unknown");
  return `${safeCountry}-${slug(safeCity)}`;
}

function latestIso(...values) {
  return values
    .filter(Boolean)
    .sort((a, b) => (Date.parse(b) || 0) - (Date.parse(a) || 0))[0] || null;
}

function mergeCanonicalCities(rows = []) {
  const byGeoId = new Map();
  rows.forEach((row) => {
    const geoId = makeGeoId(row.country, row.city);
    const previous = byGeoId.get(geoId);
    if (!previous) {
      byGeoId.set(geoId, { ...row, id: geoId, geoId });
      return;
    }
    const rowIsNewer = (Date.parse(row.lastSeenAt || row.updatedAt || "") || 0) >=
      (Date.parse(previous.lastSeenAt || previous.updatedAt || "") || 0);
    byGeoId.set(geoId, {
      ...previous,
      ...(rowIsNewer ? { lat: row.lat ?? previous.lat, lon: row.lon ?? previous.lon } : {}),
      pv: Number(previous.pv || 0) + Number(row.pv || 0),
      usersAllTime: Math.max(Number(previous.usersAllTime || 0), Number(row.usersAllTime || 0)),
      lastSeenAt: latestIso(previous.lastSeenAt, row.lastSeenAt),
      updatedAt: latestIso(previous.updatedAt, row.updatedAt),
    });
  });
  return [...byGeoId.values()];
}

function mergeCanonicalPeriods(rows = [], periodFields = []) {
  const byPeriod = new Map();
  rows.forEach((row) => {
    const geoId = makeGeoId(row.country, row.city);
    const period = periodFields.map((field) => row[field] ?? "").join(":");
    const key = `${period}:${geoId}`;
    const previous = byPeriod.get(key);
    if (!previous) {
      byPeriod.set(key, { ...row, geoId });
      return;
    }
    byPeriod.set(key, {
      ...previous,
      pv: Number(previous.pv || 0) + Number(row.pv || 0),
      uniqueVisitors: Math.max(
        Number(previous.uniqueVisitors || 0),
        Number(row.uniqueVisitors || 0)
      ),
      lastSeenAt: latestIso(previous.lastSeenAt, row.lastSeenAt),
      updatedAt: latestIso(previous.updatedAt, row.updatedAt),
    });
  });
  return [...byPeriod.values()];
}

function isKnownGeo(country, city) {
  return (
    cleanText(country, 2, "UN").toUpperCase() !== "UN" &&
    cleanText(city, 120, "unknown").toLowerCase() !== "unknown"
  );
}

function pickPersonName(data = {}, fallback = "") {
  return (
    `${data.firstName || ""} ${data.lastName || ""}`.trim() ||
    `${data.prenom || ""} ${data.nom || ""}`.trim() ||
    data.displayName ||
    data.name ||
    fallback
  );
}

function isNullIsland(lat, lng) {
  return lat === 0 && lng === 0;
}

function normalizedRole(role) {
  const value = String(role || "").toLowerCase();
  if (["client", "user", "particulier", "patient"].includes(value)) return "client";
  if (value.includes("coach")) return "coach";
  if (value.includes("club") || value.includes("salle")) return "club";
  if (value.includes("admin")) return "admin";
  return "unknown";
}

async function loadAdminGeoFromFirestore(windowKey) {
  const dailyDocs = await getDocs(collection(db, "analytics_daily"));
  const daySet = windowKey.startsWith("date:") ? new Set([windowKey.slice(5)]) : windowKey === "all" ? null : new Set(lastNDays(windowKey === "7d" ? 7 : windowKey === "30d" ? 30 : 1));
  const days = windowKey.startsWith("date:") ? [windowKey.slice(5)] : [...new Set([fmtDay(new Date()), ...dailyDocs.docs.map(d => d.id)])].filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day) && (!daySet || daySet.has(day)));
  const loadVisits = async (name, field) => ({ docs: (await Promise.all(days.map(day => getDocs(query(collection(db, "analytics_daily", day, name), orderBy(field, "desc"), limit(120)))))).flatMap(snap => snap.docs) });
  const today = fmtDay(new Date());
  const [geoSnap, dailySnap, hourlySnap, globalDailySnap, todayEventsSnap, todayVisitorsSnap] = await Promise.all([
    getDocs(collection(db, "analytics_geo")),
    getDocs(collection(db, "analytics_geo_daily")),
    getDocs(collection(db, "analytics_geo_hourly")),
    getDocs(collection(db, "analytics_daily")),
    loadVisits("events", "seenAt"),
    loadVisits("visitors", "lastSeenAt"),
  ]);

  const citiesBase = geoSnap.docs.map((docSnap) => {
    const x = docSnap.data() || {};
    const country = cleanText(x.country, 2, "UN").toUpperCase();
    const city = cleanText(x.city, 120, "unknown");
    const lat = typeof x.lat === "number" ? x.lat : null;
    const lon = typeof x.lon === "number" ? x.lon : null;
    const hasCoords = lat != null && lon != null && !isNullIsland(lat, lon);
    return {
      id: docSnap.id,
      geoId: docSnap.id,
      country,
      city,
      pv: Number(x.pv || 0),
      usersAllTime: Number(x.users || 0),
      lat: hasCoords ? lat : null,
      lon: hasCoords ? lon : null,
      lastSeenAt: toIso(x.lastSeenAt || x.updatedAt),
      updatedAt: toIso(x.updatedAt),
    };
  }).filter((row) => row.country !== "UN" && row.city.toLowerCase() !== "unknown");

  const geoDaily = dailySnap.docs.map((docSnap) => {
    const x = docSnap.data() || {};
    const [docDay, ...geoIdParts] = String(docSnap.id || "").split("__");
    const country = cleanText(x.country, 2, "UN").toUpperCase();
    const city = cleanText(x.city, 120, "unknown");
    return {
      id: docSnap.id,
      day: x.day || docDay || null,
      geoId: x.geoId || geoIdParts.join("__") || null,
      country,
      city,
      pv: Number(x.pv || 0),
      uniqueVisitors: Number(x.uniqueVisitors || 0),
      lastSeenAt: toIso(x.lastSeenAt || x.updatedAt),
      updatedAt: toIso(x.updatedAt),
    };
  }).filter((row) => row.country !== "UN" && row.city.toLowerCase() !== "unknown");

  const geoHourly = hourlySnap.docs.map((docSnap) => {
    const x = docSnap.data() || {};
    const country = cleanText(x.country, 2, "UN").toUpperCase();
    const city = cleanText(x.city, 120, "unknown");
    return {
      id: docSnap.id,
      day: x.day || null,
      hour: typeof x.hour === "number" ? x.hour : null,
      geoId: x.geoId || null,
      country,
      city,
      pv: Number(x.pv || 0),
      uniqueVisitors: Number(x.uniqueVisitors || 0),
      lastSeenAt: toIso(x.lastSeenAt || x.updatedAt),
      updatedAt: toIso(x.updatedAt),
    };
  }).filter((row) => row.country !== "UN" && row.city.toLowerCase() !== "unknown");

  const globalDaily = globalDailySnap.docs.map((docSnap) => {
    const x = docSnap.data() || {};
    const day = x.day || docSnap.id;
    return {
      id: docSnap.id,
      day,
      pv: Number(x.pageviews || x.pv || 0),
      uniqueVisitors: Number(x.uniqueVisitors || 0),
    };
  }).filter((row) => row.day);

  const visitorRows = todayVisitorsSnap.docs.map((docSnap) => {
    const x = docSnap.data() || {};
    const visitorId = x.visitorId || docSnap.id;
    const uid = String(visitorId || "").startsWith("uid:") ? String(visitorId).slice(4) : "";
    return {
      day: docSnap.ref.parent.parent.id,
      id: docSnap.id,
      visitorId,
      uid,
      role: cleanText(x.role, 40, "unknown"),
      pathFirst: cleanText(x.pathFirst, 180, ""),
      pathLast: cleanText(x.pathLast || x.pathFirst, 180, ""),
      country: cleanText(x.country, 2, "UN").toUpperCase(),
      city: cleanText(x.city, 120, "unknown"),
      lat: typeof x.lat === "number" ? x.lat : null,
      lng: typeof x.lng === "number" ? x.lng : null,
      accuracy: typeof x.accuracy === "number" ? x.accuracy : null,
      geoCapturedAt: toIso(x.geoCapturedAt),
      geoSource: cleanText(x.geoSource, 40, "network"),
      geoStatus: cleanText(x.geoStatus, 40, "unknown"),
      timeZone: cleanText(x.timeZone, 80, ""),
      firstSeenAt: toIso(x.firstSeenAt),
      lastSeenAt: toIso(x.lastSeenAt || x.firstSeenAt),
      source: "firestore-visitor",
    };
  });

  const events = todayEventsSnap.docs.map((docSnap) => {
    const x = docSnap.data() || {};
    const visitorId = x.visitorId || "";
    const uid = cleanText(x.uid, 120, "") || (String(visitorId).startsWith("uid:") ? String(visitorId).slice(4) : "");
    return {
      id: `event:${docSnap.ref.path}`,
      day: docSnap.ref.parent.parent.id,
      eventId: docSnap.id,
      visitorId,
      uid,
      role: cleanText(x.role, 40, "unknown"),
      pathFirst: cleanText(x.path, 180, ""),
      pathLast: cleanText(x.path, 180, ""),
      country: cleanText(x.country, 2, "UN").toUpperCase(),
      city: cleanText(x.city, 120, "unknown"),
      lat: typeof x.lat === "number" ? x.lat : null,
      lng: typeof x.lng === "number" ? x.lng : null,
      accuracy: typeof x.accuracy === "number" ? x.accuracy : null,
      geoCapturedAt: toIso(x.geoCapturedAt),
      geoSource: cleanText(x.geoSource, 40, "network"),
      geoStatus: cleanText(x.geoStatus, 40, "unknown"),
      timeZone: cleanText(x.timeZone, 80, ""),
      firstSeenAt: toIso(x.seenAt),
      lastSeenAt: toIso(x.seenAt),
      source: "firestore-event",
    };
  });

  const recentBase = [...events, ...visitorRows.filter(visit => !events.some(event => event.visitorId === visit.visitorId && event.lastSeenAt?.slice(0, 10) === visit.lastSeenAt?.slice(0, 10)))];
  const usersById = new Map();
  await Promise.all(
    [...new Set(recentBase.map((event) => event.uid).filter(Boolean))].map(async (uid) => {
      try {
        const snap = await getDoc(doc(db, "users", uid));
        if (!snap.exists()) return;
        const data = snap.data() || {};
        usersById.set(uid, {
          name: pickPersonName(data, uid),
          knownLocation: data.location ? { ...data.location, capturedAt: toIso(data.location.capturedAt || data.location.updatedAt) } : null,
          email: data.email || "",
          role: data.role || "",
        });
      } catch {
        // Visitors remain visible even if user enrichment fails.
      }
    })
  );

  const recentVisitors = recentBase.map((event) => {
    const person = usersById.get(event.uid);
    return {
      ...event,
      knownLocation: person?.knownLocation || null,
          personName: person?.name || (event.uid ? event.uid : "Visiteur anonyme"),
      email: person?.email || "",
      role: person?.role || event.role,
      geolocated: event.lat != null && event.lng != null,
    };
  }).sort((a, b) => String(b.lastSeenAt || "").localeCompare(String(a.lastSeenAt || "")));

  return { ok: true, today, citiesBase, geoDaily, geoHourly, globalDaily, recentVisitors };
}

async function loadAdminGeoData(windowKey) {
  const headers = { ...(await getAuthHeaders({ forceRefresh: true })) };
  recordMetric('admin-geo', 'http');
  const response = await fetch(`${getApiBase()}/analytics/admin/geo?window=${encodeURIComponent(windowKey)}`, {
    headers,
    credentials: "include",
    cache: "no-store",
  });
  const data = await readJsonResponse(response);
  if (response.ok) return { ...data, source: "api" };
  if (response.status === 404) {
    const fallbackData = await loadAdminGeoFromFirestore(windowKey);
    return { ...fallbackData, source: "firestore-fallback" };
  }
  throw new Error(data?.error || `analytics-admin-geo-failed-${response.status}`);
}

// Fit map to markers
function FitToMarkers({ points, requestKey, pending }) {
  const map = useMap();
  const fitOnce = useMemo(
    () => createGeoMapAutoFit((positions, options) => map.fitBounds(positions, options)),
    [map]
  );
  useEffect(() => {
    fitOnce(points, requestKey, pending);
  }, [points, requestKey, pending, fitOnce]);
  return null;
}

function MapZoomListener({ onZoomChange }) {
  // Keep the listener attached during synchronous fitBounds calls on rerender.
  const handlers = useMemo(() => ({
    zoomend: (event) => onZoomChange(event.target.getZoom()),
  }), [onZoomChange]);
  const map = useMapEvents(handlers);
  useEffect(() => {
    onZoomChange(map.getZoom());
  }, [map, onZoomChange]);
  return null;
}

function MapFocusController({ target, markerRefs }) {
  const map = useMap();
  useEffect(() => {
    if (!target || typeof target.lat !== "number" || typeof target.lon !== "number") return undefined;
    map.flyTo([target.lat, target.lon], Math.max(13, map.getZoom()), { animate: true, duration: 0.45 });
    const timer = window.setTimeout(() => {
      markerRefs.current.get(target.geoId)?.openPopup();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [map, markerRefs, target]);
  return null;
}

// KPI card
function StatCard({ title, value, help }) {
  const theme = useAppTheme();
  return (
    <Stat {...theme.tileProps} p={{ base: 3, md: 4 }} minW={0} overflowWrap="anywhere">
      <StatLabel color={theme.mutedText}>{title}</StatLabel>
      <StatNumber color={theme.textColor} fontSize={{ base: "xl", md: "2xl" }}><DashboardCount key={value} value={value} /></StatNumber>
      {help && <StatHelpText color={theme.mutedText}>{help}</StatHelpText>}
    </Stat>
  );
}

const METRICS = [
  { key: "pv", label: "Visites" },
  { key: "uv", label: "Visiteurs uniques" }, // ✅ wording identique dashboard
];

const WINDOWS = [
  { key: "today", label: "Aujourd’hui" },
  { key: "7d", label: "7 jours" },
  { key: "30d", label: "30 jours" },
  { key: "all", label: "Toujours" },
  { key: "date", label: "Jour précis" },
];

/* ------------------------------------ Page ------------------------------------ */
function PersonOpeningMap({ uid, clientId }) {
  const navigate = useNavigate();
  const theme = useAppTheme();
  const result = useLastOpeningLocation(uid);
  const position = result.visit?.position;
  const point = position ? [position.lat, position.lng] : null;
  return (
    <VStack as="section" align="stretch" mx="auto" maxW="1000px" px={{ base: 4, md: 8 }} py={6} spacing={4}>
      <HStack justify="space-between" flexWrap="wrap">
        <Button variant="ghost" leftIcon={<MdArrowBack />} onClick={() => navigate(clientId ? `/admin/client/${encodeURIComponent(clientId)}` : `/admin/coach/${encodeURIComponent(uid)}`)}>Retour à la fiche</Button>
        <Button variant="outline" onClick={() => navigate("/admin/geo")}>Carte générale</Button>
      </HStack>
      <Box {...theme.cardProps} p={{ base: 4, md: 6 }}>
        <LastOpeningDetails result={result} />
        {point && (
          <Box aria-label="Carte de la position enregistrée lors de la visite" role="region" h={{ base: "330px", md: "470px" }} mt={4} borderRadius="lg" overflow="hidden">
            <MapContainer key={uid + result.visit.at} center={point} zoom={13} maxZoom={19} scrollWheelZoom={false} style={{ width: "100%", height: "100%", background: "#c5ddec" }}>
              <LocalMapBackground />
              {position.accuracy > 0 && <Circle center={point} radius={position.accuracy} />}
              <CircleMarker center={point} radius={8} pathOptions={{ color: "#6b46c1", fillOpacity: 0.9 }}>
                <Tooltip>Position enregistrée, pas en direct</Tooltip>
              </CircleMarker>
            </MapContainer>
          </Box>
        )}
      </Box>
    </VStack>
  );
}

export default function AdminGeo() {
  const [params] = useSearchParams();
  const uid = params.get("coach") || params.get("person");
  const clientId = params.get("client");
  return uid && /^[a-zA-Z0-9:_-]{1,120}$/.test(uid)
    ? <PersonOpeningMap key={uid} uid={uid} clientId={clientId} /> : <GeneralAdminGeo />;
}

function GeneralAdminGeo() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // base cities from analytics_geo
  // { geoId, country, city, pv, users, lat, lon }
  const [citiesBase, setCitiesBase] = useState([]);

  // geo daily docs (analytics_geo_daily)
  // { day, geoId, country, city, pv, uniqueVisitors }
  const [geoDaily, setGeoDaily] = useState([]);

  // geo hourly docs (analytics_geo_hourly)
  // { day, hour, geoId, country, city, pv, uniqueVisitors }
  const [geoHourly, setGeoHourly] = useState([]);

  // global daily docs (analytics_daily), source de vérité pour les compteurs globaux.
  const [globalDaily, setGlobalDaily] = useState([]);
  const [recentVisitors, setRecentVisitors] = useState([]);
  const [mapVisitors, setMapVisitors] = useState({});
  const [lastLoadedAt, setLastLoadedAt] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [localPageviewDay, setLocalPageviewDay] = useState(getLocalPageviewDay);

  const [metric, setMetric] = useState("uv"); // pv | uv
  const [loadedContext, setLoadedContext] = useState(null);
  const [windowKey, setWindowKey] = useState("today"); // today | 7d | 30d | all

  const [minVal, setMinVal] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [personSearch, setPersonSearch] = useState("");
  const [mergeRadiusKm, setMergeRadiusKm] = useState(2);
  const [openPointId, setOpenPointId] = useState(null);
  const isMobileMap = useBreakpointValue({ base: true, md: false });
  const [mobilePoint, setMobilePoint] = useState(null);
  const mobileDetailsRef = useRef(null);
  const [expandedHistory, setExpandedHistory] = useState(null);
  const [historyLimit, setHistoryLimit] = useState(20);
  const [peopleLimit, setPeopleLimit] = useState(10);
  const [visitLimit, setVisitLimit] = useState(50);
  const [mapZoom, setMapZoom] = useState(2);
  const [mapFocus, setMapFocus] = useState(null);
  const [mapRecenterRequest, setMapRecenterRequest] = useState(0);
  const mapRef = useRef(null);
  const markerRefs = useRef(new Map());
  const visitorLoadKeysRef = useRef(new Set());

  const [enriching, setEnriching] = useState(false);
  const [progress, setProgress] = useState(0);
  const [autoEnrich, setAutoEnrich] = useState(true);
  const autoRanRef = useRef(false);

  const toast = useToast();

  const theme = useAppTheme();
  const cardBg = theme.surfaceBg;
  const adminPageSx = {
    ".chakra-card": {
      minWidth: 0,
      bg: theme.surfaceBg,
      border: "1px solid",
      borderColor: theme.borderColor,
      borderRadius: "2xl",
      boxShadow: theme.cardProps.boxShadow,
      overflow: "hidden",
    },
    ".chakra-card__header": {
      borderBottom: "1px solid",
      borderColor: theme.borderColor,
    },
    ".chakra-table th": {
      color: theme.mutedText,
      borderColor: theme.borderColor,
      letterSpacing: "0.08em",
      textTransform: "uppercase",
      fontSize: "xs",
    },
    ".chakra-table td": { borderColor: theme.borderColor },
    ".chakra-input, .chakra-select": {
      bg: theme.surfaceSoft,
      borderColor: theme.borderColor,
    },
    ".leaflet-tooltip.geo-cluster-count": {
      bg: "transparent",
      border: 0,
      boxShadow: "none",
      color: "white",
      fontWeight: 600,
      fontSize: "12px",
    },
  };

  const todayKey = useMemo(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()), []);
  const contextKey = `${user?.uid || ""}:${windowKey}`;
  const activeContext = useRef(contextKey);
  activeContext.current = contextKey;
  const handleMapZoomChange = useCallback((zoom) => setMapZoom(zoom), []);

  useEffect(() => {
    const handler = () => setLocalPageviewDay(getLocalPageviewDay());
    window.addEventListener("BYL_PAGEVIEW_MARKED", handler);
    return () => window.removeEventListener("BYL_PAGEVIEW_MARKED", handler);
  }, []);

  useEffect(() => { setMapFocus(null); setMobilePoint(null); setOpenPointId(null); setExpandedHistory(null); setVisitLimit(50); }, [windowKey, roleFilter, personSearch, search]);

  // Load analytics via backend Admin SDK, with Firestore fallback if prod backend is behind.
  useEffect(() => {
    let mounted = true;

    (async () => {
      if (authLoading) return;
      setLoading(true);
      setRefreshing(false);
      setLoadError("");
      setRecentVisitors([]); setCitiesBase([]); setGeoDaily([]); setGeoHourly([]); setGlobalDaily([]);
      try {
        if (!user?.uid || !isAdmin) {
          throw new Error("admin-session-required");
        }
        const data = await loadAdminGeoData(windowKey);

        if (mounted) {
          setCitiesBase(Array.isArray(data.citiesBase) ? data.citiesBase : []);
          setGeoDaily(Array.isArray(data.geoDaily) ? data.geoDaily : []);
          setGeoHourly(Array.isArray(data.geoHourly) ? data.geoHourly : []);
          setGlobalDaily(Array.isArray(data.globalDaily) ? data.globalDaily : []);
          setRecentVisitors(Array.isArray(data.recentVisitors) ? data.recentVisitors : []);
          setLastLoadedAt(new Date());
        }
      } catch (e) {
        console.error("AdminGeo fetch error:", e);
        const message =
          e?.message === "admin-session-required"
            ? "Session admin non prête ou non autorisée."
            : `Erreur analytics admin: ${e?.message || "inconnue"}`;
        if (mounted) setLoadError(message);
        toast({ status: "error", description: message });
      } finally {
        if (mounted) { setLoadedContext(contextKey); setLoading(false); }
      }
    })();

    return () => { mounted = false; };
  }, [toast, authLoading, user?.uid, isAdmin, windowKey, contextKey]);

  const reloadAnalytics = useCallback(async ({ silent = false } = {}) => {
    if (!user?.uid || !isAdmin) throw new Error("admin-session-required");
    if (!silent) setRefreshing(true);
    try {
      const data = await loadAdminGeoData(windowKey);
      if (activeContext.current !== contextKey) return;
      setCitiesBase(mergeCanonicalCities(Array.isArray(data.citiesBase) ? data.citiesBase : []));
      setGeoDaily(mergeCanonicalPeriods(Array.isArray(data.geoDaily) ? data.geoDaily : [], ["day"]));
      setGeoHourly(mergeCanonicalPeriods(Array.isArray(data.geoHourly) ? data.geoHourly : [], ["day", "hour"]));
      setGlobalDaily(Array.isArray(data.globalDaily) ? data.globalDaily : []);
      setRecentVisitors(Array.isArray(data.recentVisitors) ? data.recentVisitors : []);
      setLastLoadedAt(new Date());
      setLoadError("");
    } finally {
      if (!silent && activeContext.current === contextKey) setRefreshing(false);
    }
  }, [user?.uid, isAdmin, windowKey, contextKey]);

  const loadMapVisitors = useCallback(async (point) => {
    if (!point?.geoId || !user?.uid || !isAdmin) return;
    const cacheKey = `${windowKey}:${point.geoId}`;
    if (visitorLoadKeysRef.current.has(cacheKey)) return;
    visitorLoadKeysRef.current.add(cacheKey);
    setMapVisitors((current) => ({
      ...current,
      [cacheKey]: { ...(current[cacheKey] || {}), loading: true, error: "" },
    }));
    try {
      const response = await fetch(
        `${getApiBase()}/analytics/admin/geo/${encodeURIComponent(point.geoId)}/visitors?window=${encodeURIComponent(windowKey)}`,
        {
          headers: { ...(await getAuthHeaders()) },
          credentials: "include",
          cache: "no-store",
        }
      );
      const data = await readJsonResponse(response);
      if (!response.ok) throw new Error(data?.error || `geo-visitors-${response.status}`);
      setMapVisitors((current) => ({
        ...current,
        [cacheKey]: { loading: false, error: "", visitors: Array.isArray(data.visitors) ? data.visitors : [] },
      }));
      return Array.isArray(data.visitors) ? data.visitors : [];
    } catch (error) {
      setMapVisitors((current) => ({
        ...current,
        [cacheKey]: { loading: false, error: error?.message || "geo-visitors-failed", visitors: [] },
      }));
      return [];
    } finally {
      visitorLoadKeysRef.current.delete(cacheKey);
    }
  }, [isAdmin, user?.uid, windowKey]);

  useEffect(() => {
    if (authLoading || !user?.uid || !isAdmin) return undefined;
    if (windowKey.startsWith("date:") && windowKey.slice(5) !== todayKey) return undefined;
    let refreshTimer;
    const onLocalVisitSaved = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => reloadAnalytics({ silent: true }).catch(() => {}), 300);
    };
    window.addEventListener("BYL_PAGEVIEW_MARKED", onLocalVisitSaved);
    const id = window.setInterval(() => {
      reloadAnalytics({ silent: true }).catch(() => {});
    }, 15000);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(refreshTimer);
      window.removeEventListener("BYL_PAGEVIEW_MARKED", onLocalVisitSaved);
    };
  }, [authLoading, user?.uid, isAdmin, reloadAnalytics, windowKey, todayKey]);

  // Compute day set for selected window
  const daySet = useMemo(() => {
    if (windowKey.startsWith("date:")) return new Set([windowKey.slice(5)]);
    if (windowKey === "today") return new Set([todayKey]);
    if (windowKey === "7d") return new Set(lastNDays(7));
    if (windowKey === "30d") return new Set(lastNDays(30));
    return null; // all-time
  }, [windowKey, todayKey]);

  // Aggregate values per geoId depending on window + metric
  const aggByGeoId = useMemo(() => {
    const out = {};
    if (windowKey === "all") {
      citiesBase.forEach(c => { out[c.geoId] = metric === "pv" ? (c.pv || 0) : (c.usersAllTime || 0); });
    } else {
      geoDaily.forEach(d => {
        if (!d.geoId || !daySet?.has(d.day)) return;
        out[d.geoId] = (out[d.geoId] || 0) + (metric === "pv" ? (d.pv || 0) : (d.uniqueVisitors || 0));
      });
    }
    // Historical visits may receive a city after their counters were recorded.
    // Use observed counts as a lower bound, never add them to canonical counters.
    const seen = new Set(), observed = {};
    recentVisitors.forEach(visit => {
      const date = toDate(visit.lastSeenAt || visit.firstSeenAt);
      if (!date || (daySet && !daySet.has(visit.day || fmtDay(date))) || !isKnownGeo(visit.country, visit.city)) return;
      const geoId = visit.geoId || makeGeoId(visit.country, visit.city);
      const visitor = visit.visitorId || visit.uid || visit.id;
      const key = metric === "pv" ? `${geoId}:${visit.id}`
        : `${geoId}:${windowKey === "all" ? "" : (visit.day || fmtDay(date))}:${visitor}`;
      if (seen.has(key)) return;
      seen.add(key);
      observed[geoId] = (observed[geoId] || 0) + 1;
    });
    Object.entries(observed).forEach(([key, count]) => { out[key] = Math.max(out[key] || 0, count); });
    return out;
  }, [windowKey, metric, citiesBase, geoDaily, daySet, recentVisitors]);

  // Merge base (coords/city) + aggregated value
  const cities = useMemo(() => {
    const byGeoId = new Map(
      citiesBase.map((c) => [
        c.geoId,
        {
          ...c,
          value: aggByGeoId[c.geoId] || 0,
        },
      ])
    );
    {
      recentVisitors.forEach((visit) => {
        const visitDate = toDate(visit.lastSeenAt || visit.firstSeenAt);
        if (!visitDate || (daySet && !daySet.has(visit.day || fmtDay(visitDate)))) return;
        if (!isKnownGeo(visit.country, visit.city)) return;
        const geoId = visit.geoId || makeGeoId(visit.country, visit.city);
        if (byGeoId.has(geoId)) return;
        byGeoId.set(geoId, {
          id: geoId,
          geoId,
          country: cleanText(visit.country, 2, "UN").toUpperCase(),
          city: cleanText(visit.city, 120, "unknown"),
          pv: 0,
          usersAllTime: 0,
          lat: typeof visit.lat === "number" && !isNullIsland(visit.lat, Number(visit.lng)) ? visit.lat : null,
          lon: typeof visit.lng === "number" && !isNullIsland(Number(visit.lat), visit.lng) ? visit.lng : null,
          lastSeenAt: visit.lastSeenAt || visit.firstSeenAt || null,
          updatedAt: visit.lastSeenAt || visit.firstSeenAt || null,
          value: aggByGeoId[geoId] || 0,
          _fromRecentVisitor: true,
        });
      });
    }
    const arr = [...byGeoId.values()];
    return arr.sort((a, b) => (b.value || 0) - (a.value || 0));
  }, [citiesBase, aggByGeoId, daySet, recentVisitors]);

  // KPI (global)
  const kpi = useMemo(() => {
    const total = cities.reduce((a, c) => a + (c.value || 0), 0);
    const nbCities = cities.filter(city => city.value > 0).length;

    const byCountry = {};
    cities.forEach((c) => {
      byCountry[c.country] = (byCountry[c.country] || 0) + (c.value || 0);
    });

    const top = Object.entries(byCountry)
      .map(([k, v]) => ({ country: k, value: v }))
      .filter((entry) => entry.value > 0)
      .sort((a, b) => b.value - a.value)[0];
    const topCity = cities.find((c) => (c.value || 0) > 0);

    return {
      total,
      nbCities,
      topCountry: top?.country || "-",
      topCountryValue: top?.value || 0,
      topCity: topCity?.city || "-",
      topCityCountry: topCity?.country || "",
      topCityValue: topCity?.value || 0,
    };
  }, [cities, citiesBase.length]);

  const globalKpiTotal = useMemo(() => {
    const selectedDocs =
      windowKey === "all"
        ? globalDaily
        : globalDaily.filter((d) => d.day && daySet?.has(d.day));

    const fromGlobal = selectedDocs.reduce(
      (sum, d) => sum + (metric === "pv" ? Number(d.pv || 0) : Number(d.uniqueVisitors || 0)),
      0
    );
    const liveLocalVisitor =
      metric === "uv" && windowKey === "today" && localPageviewDay === todayKey ? 1 : 0;

    // Si la source globale n'existe pas encore, on garde le total géolocalisé.
    return Math.max(fromGlobal || kpi.total, liveLocalVisitor);
  }, [globalDaily, windowKey, daySet, metric, kpi.total, localPageviewDay, todayKey]);

  

  

  // Filter + search
  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return cities
      .filter((c) => (c.value || 0) >= (minVal || 0))
      .filter((c) =>
        s
          ? (c.city || "").toLowerCase().includes(s) || (c.country || "").toLowerCase().includes(s)
          : true
      )
      .sort((a, b) => (b.value || 0) - (a.value || 0));
  }, [cities, minVal, search]);

  const peopleFilterActive = roleFilter !== "all" || Boolean(personSearch.trim());
  const visitorMatchesFilters = useCallback((visitor) => {
    if (roleFilter !== "all" && normalizedRole(visitor?.role) !== roleFilter) return false;
    const needle = personSearch.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!needle) return true;
    const haystack = `${visitor?.personName || ""} ${visitor?.email || ""}`
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    return haystack.includes(needle);
  }, [personSearch, roleFilter]);

  useEffect(() => {
    if (!peopleFilterActive) return;
    getGeoVisitorLoadBatch(filtered, mapVisitors, windowKey).forEach(loadMapVisitors);
  }, [filtered, loadMapVisitors, mapVisitors, peopleFilterActive, windowKey]);

  const visibleCities = useMemo(() => {
    if (!peopleFilterActive) return filtered;
    return filtered.filter((point) => {
      const state = mapVisitors[`${windowKey}:${point.geoId}`];
      if (!state || state.loading) return true;
      return (state.visitors || []).some(visitorMatchesFilters);
    });
  }, [filtered, mapVisitors, peopleFilterActive, visitorMatchesFilters, windowKey]);
  const displayedRecentVisitors = useMemo(
    () => recentVisitors.filter(visitorMatchesFilters),
    [recentVisitors, visitorMatchesFilters]
  );

  const peopleFilterLoading = peopleFilterActive && filtered.some((point) => {
    const state = mapVisitors[`${windowKey}:${point.geoId}`];
    return !state || state.loading;
  });

  const measuredPoints = useMemo(() => visitMapPoints(displayedRecentVisitors.filter(visit => {
    const place = `${visit.city || ''} ${visit.country || ''}`.toLowerCase();
    return !search.trim() || place.includes(search.trim().toLowerCase());
  })), [displayedRecentVisitors, search]);
  const mapBoundsPoints = measuredPoints;
  const mapFitRequestKey = JSON.stringify([
    windowKey, metric, minVal, search.trim(), roleFilter, personSearch.trim(), mapRecenterRequest,
  ]);

  const visualClusterRadiusKm = useMemo(() => {
    if (mapZoom <= 4) return 700;
    if (mapZoom <= 6) return 250;
    if (mapZoom <= 8) return 75;
    if (mapZoom <= 10) return 15;
    if (mapZoom <= 12) return mergeRadiusKm;
    return 0;
  }, [mapZoom, mergeRadiusKm]);
  const renderedMapPoints = useMemo(
    () => clusterGeoPoints(measuredPoints, visualClusterRadiusKm),
    [measuredPoints, visualClusterRadiusKm]
  );
  useEffect(() => {
    if (isMobileMap && mapFocus?.visit) {
      setMobilePoint({ isCluster: false, members: [{ ...mapFocus.visit, lat: mapFocus.lat, lng: mapFocus.lon }] });
    }
  }, [mapFocus, isMobileMap]);
  useEffect(() => {
    if (isMobileMap && mobilePoint) mobileDetailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [mobilePoint, isMobileMap]);
  const focusCityOnMap = useCallback((city) => {
    const point = measuredPoints.find(p => makeGeoId(p.country, p.city) === city.geoId);
    if (point) setMapFocus({ ...point, visit: point, requestId: Date.now() });
  }, [measuredPoints]);

  // Latest actual visit in the selected period, with aggregate fallback.
  const lastVisitByGeoId = useMemo(() => {
    const out = {}; // geoId -> { lastHour, lastValue, lastSeenAt }
    geoHourly.forEach((h) => {
      if (!h.geoId || !h.day || h.hour == null) return;
      if (daySet && !daySet.has(h.day)) return;

      const val = metric === "pv" ? (h.pv || 0) : (h.uniqueVisitors || 0);
      if (val <= 0) return;

      const seenMs = toDate(h.lastSeenAt || h.updatedAt)?.getTime() || 0;
      const prev = out[h.geoId];
      if (!prev || seenMs > prev.seenMs || (!seenMs && h.hour > prev.lastHour)) {
        out[h.geoId] = {
          lastHour: h.hour,
          lastValue: val,
          lastSeenAt: h.lastSeenAt || h.updatedAt || "",
          seenMs,
        };
      }
    });

    geoDaily.forEach((d) => {
      if (!d.geoId || (daySet && !daySet.has(d.day))) return;
      const val = metric === "pv" ? (d.pv || 0) : (d.uniqueVisitors || 0);
      const seenMs = toDate(d.lastSeenAt || d.updatedAt)?.getTime() || 0;
      if (!seenMs) return;
      const prev = out[d.geoId];
      if (!prev || seenMs > prev.seenMs) {
        out[d.geoId] = {
          lastHour: new Date(seenMs).getHours(),
          lastValue: val,
          lastSeenAt: d.lastSeenAt || d.updatedAt || "",
          seenMs,
        };
      }
    });
    const eventLatest = {};
    recentVisitors.forEach(visit => {
      if (!isKnownGeo(visit.country, visit.city)) return;
      const date = toDate(visit.lastSeenAt || visit.firstSeenAt);
      if (!date || (daySet && !daySet.has(visit.day || fmtDay(date)))) return;
      const seenMs = date.getTime();
      if (!Number.isFinite(seenMs)) return;
      const geoId = visit.geoId || makeGeoId(visit.country, visit.city);
      if (!eventLatest[geoId] || seenMs > eventLatest[geoId].seenMs) {
        eventLatest[geoId] = { lastSeenAt: visit.lastSeenAt || visit.firstSeenAt, seenMs, lastHour: date.getHours() };
      }
    });
    return { ...out, ...eventLatest };
  }, [geoDaily, geoHourly, daySet, metric, recentVisitors]);

  // Eligible for geocoding
  const eligibleToGeocode = (c) =>
    (c.lat == null || c.lon == null) &&
    c.country &&
    c.country !== "UN" &&
    c.city &&
    String(c.city).toLowerCase() !== "unknown";

  // Enrich coords
  const enrichMissingCoords = async (source = "manual") => {
    const missing = filtered.filter(eligibleToGeocode);

    if (missing.length === 0) {
      if (source === "manual") {
        toast({ status: "success", description: i18n.t("auto.AdminGeo.toutes_les_villes_affichees_ont_des_coordonnees", "Toutes les villes affichées ont des coordonnées.") });
      }
      return;
    }

    setEnriching(true);
    setProgress(0);

    const batch = source === "auto" ? Math.min(missing.length, 30) : missing.length;
    const toProcess = missing.slice(0, batch);

    try {
      const response = await fetch(`${getApiBase()}/analytics/admin/geo/enrich`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders({ forceRefresh: true })) },
        credentials: "include",
        body: JSON.stringify({ geoIds: toProcess.map((city) => city.geoId), limit: batch }),
      });
      const data = await readJsonResponse(response);
      if (!response.ok) throw new Error(data?.error || "analytics-geo-enrich-failed");
      setProgress(100);
      if (Array.isArray(data.updated) && data.updated.length > 0) {
        await reloadAnalytics();
      }
    } catch (e) {
      console.warn("geocode error", e);
      if (source === "manual") {
        toast({ status: "error", description: i18n.t("auto.AdminGeo.enrichissement_impossible_via_l_api_admin", "Enrichissement impossible via l’API admin.") });
      }
    } finally {
      setEnriching(false);
    }

    if (source === "manual") {
      toast({ status: "success", description: i18n.t("auto.AdminGeo.enrichissement_termine", "Enrichissement terminé.") });
    }
  };

  // Auto-run once
  useEffect(() => {
    if (loading) return;
    if (autoRanRef.current) return;
    if (!autoEnrich) return;

    const hasMissingEligible = filtered.some(eligibleToGeocode);
    if (!hasMissingEligible) {
      autoRanRef.current = true;
      return;
    }
    autoRanRef.current = true;
    enrichMissingCoords("auto");
     
  }, [loading, autoEnrich, filtered]);

  const windowLabel = windowKey.startsWith("date:") ? new Date(`${windowKey.slice(5)}T12:00:00`).toLocaleDateString("fr-FR") : WINDOWS.find((w) => w.key === windowKey)?.label || "30 jours";

  const maxVal = useMemo(() => {
    const m = Math.max(1, ...cities.map((c) => c.value || 0));
    return Math.max(10, Math.ceil(m));
  }, [cities]);

  // ✅ label UI clarifié pour la fenêtre "Toujours" en visiteurs uniques
  const metricLabelUi = useMemo(() => {
    if (metric !== "uv") return "Visites";
    return windowKey === "all" ? "Visiteurs uniques (toujours)" : "Visiteurs uniques";
  }, [metric, windowKey]);

  const renderPointDetails = (point, mobile = false) => {
    const people = new Map(point.members.map(member => [member.uid || member.visitorId || member.id, member]));
    return (<Box color={mobile ? theme.textColor : "gray.800"} fontSize="sm" lineHeight="1.6" overflowWrap="anywhere" sx={{ "p": { margin: 0 }, "button": { whiteSpace: "normal", height: "auto", minHeight: mobile ? "44px" : "32px", py: 2 }, "summary": { minHeight: "44px", py: 2 } }}>
                        <Text fontWeight="600">{point.isCluster ? `${people.size} personne(s) · ${point.members.length} position(s)` : 'Position enregistrée'}</Text>
                        {point.isCluster && <Button size="sm" my={2} onClick={() => mapRef.current?.fitBounds(point.members.map(member => [member.lat, member.lon]), { maxZoom: 18, padding: [35, 35] })}>Séparer les positions</Button>}
                        <Stack spacing={4} mt={3} maxH={mobile ? "none" : "280px"} overflowY={mobile ? "visible" : "auto"}>
                          {[...people.values()].slice(0, peopleLimit).map(person => <Box key={person.uid || person.visitorId || person.id} borderTopWidth="1px" pt={2}>
                            <Text fontWeight="600">{person.personName || 'Visiteur anonyme'}</Text>
                            <Text fontSize="sm">{person.email}</Text>
                            <Text fontSize="sm">{getVisitLocationDisplay(person).label}</Text>

                            <Text fontSize="sm">Position mesurée : {formatDateTime(person.geoCapturedAt || person.lastSeenAt)}</Text>
                            <Box as="details" mt={2} onToggle={event => { const id = person.uid || person.visitorId || person.id; if (event.currentTarget.open) { setExpandedHistory(id); setHistoryLimit(20); } else setExpandedHistory(current => current === id ? null : current); }}>
                              <Box as="summary" cursor="pointer" fontWeight="600" fontSize="sm">Visites enregistrées · {windowLabel}</Box>
                              <Text fontSize="sm" my={2}>De la plus récente à la plus ancienne, parmi les visites chargées (120 maximum par jour). Une position reçue peut être enregistrée sans clic.</Text>
                              {expandedHistory === (person.uid || person.visitorId || person.id) && visitorVisitHistory(recentVisitors, person).slice(0, historyLimit).map((visit, index) => <Box key={`${visit.id}-${index}`} py={2} borderTopWidth="1px">
                                <Text fontSize="sm" fontWeight="600">{formatDateTime(visit.lastSeenAt || visit.firstSeenAt)}</Text>
                                <Text fontSize="sm">{getVisitLocationDisplay(visit).label}</Text>
                                <Text fontSize="sm">{getVisitLocationDisplay(visit).detail}</Text>
                                <Text fontSize="sm" overflowWrap="anywhere">Page : {String(visit.pathLast || visit.pathFirst || '—').split(/[?#]/)[0]}</Text>
                                {isValidMapPoint({ lat: visit.lat, lon: visit.lng }) && <Button size="sm" mt={1} onClick={() => setMapFocus({ lat: visit.lat, lon: visit.lng, visit, requestId: Date.now() })}>Voir cette position</Button>}
                              </Box>)}
                              {expandedHistory === (person.uid || person.visitorId || person.id) && visitorVisitHistory(recentVisitors, person).length > historyLimit && <Button size="sm" onClick={() => setHistoryLimit(n => n + 20)}>Afficher 20 visites supplémentaires</Button>}
                            </Box>
                          </Box>)}
                          {people.size > peopleLimit && <Button size="sm" onClick={() => setPeopleLimit(n => n + 10)}>Afficher plus de personnes</Button>}
                        </Stack>
                      </Box>);
  };

  if (loading || loadedContext !== contextKey) {
    return <AppLoading label={i18n.t("auto.AdminGeo.chargement_de_la_geographie", "Chargement de la géographie...")} />;
  }

  return (
    <Box p={{ base: 4, md: 8 }} bg={theme.pageBg} color={theme.textColor} minH="calc(100vh - 112px)" sx={adminPageSx}>
      <VStack align="stretch" spacing={{ base: 4, md: 6 }} maxW="1440px" mx="auto" minW={0}>
      <HStack justify="space-between" align="center" flexWrap="wrap" gap={3}>
        <Button
          variant="outline"
          leftIcon={<Icon as={MdArrowBack} />}
          onClick={() => navigate("/admin")}
        >{i18n.t("auto.AdminGeo.retour_dashboard_admin", "Retour dashboard admin")}</Button>
        <HStack spacing={2}>
          <Button
            size="sm"
            variant="outline"
            isLoading={refreshing}
            onClick={() => reloadAnalytics().catch((e) => {
              toast({ status: "error", description: e?.message || "Actualisation impossible" });
            })}
          >
            Actualiser
          </Button>
          <Badge borderRadius="full" px={3} py={1}>{i18n.t("auto.AdminGeo.analytics_geolocalisees", "Analytics géolocalisées")}</Badge>
        </HStack>
      </HStack>

      <Box
        {...theme.cardProps}
        p={{ base: 5, md: 7 }}
        position="relative"
        overflow="hidden"
        _before={{
          content: '""',
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(circle at 14% 8%, rgba(59,130,246,.18), transparent 34%), radial-gradient(circle at 86% 12%, rgba(16,185,129,.14), transparent 30%)",
        }}
      >
        <Box position="relative">
          <Badge borderRadius="full" px={3} mb={3}>{i18n.t("auto.AdminGeo.admin_analytics", "Admin analytics")}</Badge>
          <Heading letterSpacing="-0.05em">{i18n.t("auto.AdminGeo.geographie_trafic_par_villes", "Géographie — trafic par villes")}</Heading>
          <Text color={theme.mutedText} mt={2}>{i18n.t("auto.AdminGeo.visualisez_les_villes_pays_et_volumes_de_visites_a", "Visualisez les villes, pays et volumes de visites avec les mêmes repères que le dashboard.")}</Text>
        </Box>
      </Box>

      {loadError && (
        <Alert status="error" borderRadius="xl">
          <AlertIcon />
          <Box>
            <Text fontWeight="600">{i18n.t("auto.AdminGeo.analytics_non_chargees", "Analytics non chargées")}</Text>
            <Text fontSize="sm">{loadError}</Text>
          </Box>
        </Alert>
      )}

      <SimpleGrid columns={{ base: 2, lg: 4 }} spacing={{ base: 3, md: 4 }} minW={0}>
        <StatCard
          title={`${metricLabelUi} (${windowLabel})`}
          value={globalKpiTotal}
          help={metric === "pv" ? "pages vues" : "visiteurs uniques"}
        />
        <StatCard title={i18n.t("auto.AdminGeo.villes_suivies", "Villes suivies")} value={kpi.nbCities} help="docs uniques" />
        <StatCard
          title={i18n.t("auto.AdminGeo.pays_top", "Pays top")}
          value={kpi.topCountry}
          help={`${kpi.topCountryValue} ${metric === "pv" ? "visites" : (windowKey === "all" ? "uniques (toujours)" : "visiteurs uniques")}`}
        />
        <StatCard
          title={i18n.t("auto.AdminGeo.ville_top", "Ville top")}
          value={kpi.topCity}
          help={`${kpi.topCityCountry ? `${kpi.topCityCountry} • ` : ""}${kpi.topCityValue} ${metric === "pv" ? "visites" : (windowKey === "all" ? "uniques (toujours)" : "visiteurs uniques")}`}
        />

      </SimpleGrid>

        <Card bg={cardBg} borderRadius="xl" shadow="sm" minW={0} sx={{ '.chakra-badge': { whiteSpace: 'normal', overflowWrap: 'anywhere' } }}>
          <CardHeader pb={0}><Heading size="md">Filtres et affichage</Heading></CardHeader>
          <CardBody>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
              <Box>
                <Text fontSize="sm" color={theme.mutedText} mb={1}>{"Statistiques par ville"}</Text>
                <Select
                  value={metric}
                  onChange={(e) => { setMetric(e.target.value); setMinVal(1); }}
                >
                  {METRICS.map((m) => (
                    <option key={m.key} value={m.key}>{m.label}</option>
                  ))}
                </Select>
              </Box>
              <Box>
                <Text fontSize="sm" color={theme.mutedText} mb={1}>{i18n.t("auto.AdminGeo.fenetre", "Fenêtre")}</Text>
                <Select
                  aria-label="Période affichée"
                  value={windowKey.startsWith("date:") ? "date" : windowKey}
                  onChange={(e) => { setWindowKey(e.target.value === "date" ? `date:${todayKey}` : e.target.value); setMinVal(1); }}
                >
                  {WINDOWS.map((w) => (
                    <option key={w.key} value={w.key}>{w.label}</option>
                  ))}
                </Select>
                {windowKey.startsWith("date:") && <FormControl mt={3}>
                  <FormLabel htmlFor="admin-geo-day">Jour à consulter</FormLabel>
                  <Input id="admin-geo-day" type="date" min="2000-01-01" max={todayKey}
                    value={windowKey.slice(5)} onChange={event => {
                      const day = event.target.value;
                      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && day >= "2000-01-01" && day <= todayKey) {
                        setWindowKey(`date:${day}`); setMinVal(1);
                      }
                    }} />
                </FormControl>}
              </Box>
            </SimpleGrid>

            {/* ✅ Clarification sémantique */}
            {metric === "uv" && windowKey === "all" && (
              <Box mt={3}>
                <Badge colorScheme="purple" variant="subtle">{i18n.t("auto.AdminGeo.toujours_uniques_all_time_par_ville_analytics_geo_", "“Toujours” = uniques all-time par ville (analytics_geo.users)")}</Badge>
              </Box>
            )}
            {metric === "uv" && windowKey !== "all" && (
              <Box mt={3}>
                <Badge colorScheme="blue" variant="subtle">
                  {windowLabel}{i18n.t("auto.AdminGeo.somme_des_uniques_journaliers_analytics_geo_daily_", "= somme des uniques journaliers (analytics_geo_daily.uniqueVisitors)")}</Badge>
              </Box>
            )}

            <HStack spacing={3} mt={4}>
              <Tag size="md">{i18n.t("auto.AdminGeo.filtre", "Filtre ≥")}{minVal} {metric === "pv" ? "visites" : (windowKey === "all" ? "uniques" : "visiteurs uniques")}
              </Tag>
              <Slider
                aria-label={i18n.t("auto.AdminGeo.min_val", "min-val")}
                min={1}
                max={maxVal}
                value={minVal}
                onChange={setMinVal}
              >
                <SliderTrack><SliderFilledTrack /></SliderTrack>
                <SliderThumb />
              </Slider>
            </HStack>

            <Stack direction={{ base: "column", sm: "row" }} mt={3}>
              <Input
                placeholder={i18n.t("auto.AdminGeo.recherche_ville_ou_pays_iso2", "Recherche ville ou pays (ISO2)")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Button onClick={() => {
                setSearch("");
                setPersonSearch("");
                setRoleFilter("all");
                setMergeRadiusKm(2);
                setMinVal(1);
              }}>{i18n.t("exerciseBank.reset", "Réinitialiser")}</Button>
            </Stack>

            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mt={3}>
              <FormControl>
                <FormLabel fontSize="sm" mb={1}>Rôle</FormLabel>
                <Select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
                  <option value="all">Tous les rôles</option>
                  <option value="client">Clients / patients</option>
                  <option value="coach">Coachs</option>
                  <option value="club">Clubs / salles</option>
                  <option value="admin">Administrateurs</option>
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" mb={1}>Personne</FormLabel>
                <Input
                  placeholder="Nom ou e-mail"
                  value={personSearch}
                  onChange={(event) => setPersonSearch(event.target.value)}
                />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" mb={1}>Regrouper les positions proches</FormLabel>
                <Select value={mergeRadiusKm} onChange={(event) => setMergeRadiusKm(Number(event.target.value))}>
                  <option value={1}>Rayon de 1 km</option>
                  <option value={2}>Rayon de 2 km</option>
                  <option value={5}>Rayon de 5 km</option>
                </Select>
              </FormControl>
            </SimpleGrid>
            {peopleFilterLoading && (
              <HStack mt={3} spacing={2}>
                <Progress size="xs" isIndeterminate flex="1" />
                <Text fontSize="xs" color={theme.mutedText}>Application du filtre aux différentes zones…</Text>
              </HStack>
            )}

            <FormControl display="flex" alignItems="center" mt={4}>
              <FormLabel htmlFor="auto-enrich" mb="0">{i18n.t("auto.AdminGeo.auto_geocoder_a_l_ouverture", "Auto-géocoder à l’ouverture")}</FormLabel>
              <Switch
                id="auto-enrich"
                isChecked={autoEnrich}
                onChange={(e) => setAutoEnrich(e.target.checked)}
                colorScheme="blue"
              />
            </FormControl>

            {/* Petit rappel heure locale */}
            <Box mt={3}>
              <Badge colorScheme="gray" variant="subtle">{i18n.t("auto.AdminGeo.heures_heure_locale_du_visiteur_analytics_geo_hour", "Heures = heure locale du visiteur (analytics_geo_hourly)")}</Badge>
            </Box>
          </CardBody>
        </Card>

      <Card maxH={{ base: "430px", md: "460px" }} display="flex" flexDirection="column">
        <CardHeader>
          <Stack spacing={3}>
            <HStack justify="space-between" align="center" flexWrap="wrap" gap={3}>
              <Heading size="md">Dernières visites · {windowLabel}</Heading>
              <HStack flexWrap="wrap">
                {lastLoadedAt && (
                  <Tag variant="subtle" colorScheme="gray">
                    MAJ {formatDateTime(lastLoadedAt)}
                  </Tag>
                )}
                <Tag>{displayedRecentVisitors.length} visites enregistrées</Tag>
              </HStack>
            </HStack>
            <HStack flexWrap="wrap" gap={2}>
              <Tag variant="subtle" colorScheme="purple">{windowLabel}</Tag>
              {roleFilter !== "all" ? <Tag colorScheme="orange">Rôle : {roleFilter}</Tag> : null}
              {personSearch.trim() ? <Tag colorScheme="cyan">Personne : {personSearch.trim()}</Tag> : null}
            </HStack>
            <Text fontSize="xs" color={theme.mutedText}>
              Une ligne correspond à une visite, pas à une personne distincte. La position peut manquer
              si la localisation est refusée, indisponible ou pas encore reçue au moment de la visite. Jusqu’à 120 visites par jour sont affichées, de la plus récente à la plus ancienne.
            </Text>
          </Stack>
        </CardHeader>
        <CardBody overflowY="auto" p={0}>
          {displayedRecentVisitors.length > visitLimit && <Button m={3} size="sm" onClick={() => setVisitLimit(n => n + 50)}>Afficher 50 visites supplémentaires ({visitLimit} / {displayedRecentVisitors.length})</Button>}
          <Stack display={{ base: "flex", lg: "none" }} px={4} pb={4} spacing={3}>
            {displayedRecentVisitors.slice(0, visitLimit).map((visit, index) => {
              const place = getVisitLocationDisplay(visit);
              return (
                <Box key={`${visit.id || visit.visitorId}-${index}`} borderWidth="1px" borderRadius="lg" p={3} overflowWrap="anywhere">
                  <Text fontWeight="600">{visit.personName || "Visiteur anonyme"}</Text>
                  <Text fontSize="xs" color={theme.mutedText}>{visit.email || visit.uid || "—"}</Text>
                  <Text mt={2} fontWeight="600">{place.label}</Text>
                  {place.detail && <Text fontSize="xs" color={theme.mutedText}>{place.detail}</Text>}
                  {Number.isFinite(visit.lat) && Number.isFinite(visit.lng) && !(visit.lat === 0 && visit.lng === 0) && <Button size="xs" mt={1} onClick={() => { setMapFocus({ lat: visit.lat, lon: visit.lng, visit, requestId: Date.now() }); mapRef.current?.getContainer().scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>Voir le point relevé</Button>}
                  <Text fontSize="sm" mt={2}>{formatDateTime(visit.lastSeenAt || visit.firstSeenAt) || "—"}</Text>
                  <Text fontSize="xs" color={theme.mutedText}>{String(visit.pathLast || visit.pathFirst || "—").split(/[?#]/)[0]}</Text>
                </Box>
              );
            })}
            {!displayedRecentVisitors.length && <Text>Aucune visite enregistrée sur cette période.</Text>}
          </Stack>
          <Box display={{ base: "none", lg: "block" }} overflowX="auto" px={{ base: 3, md: 4 }} pb={4}>
            <Table size="sm" variant="simple" minW="760px">
              <Thead position="sticky" top={0} zIndex={1} bg={cardBg}>
                <Tr>
                  <Th>{i18n.t("auto.AdminGeo.personne", "Personne")}</Th>
                  <Th>{i18n.t("auto.AdminGeo.lieu", "Lieu")}</Th>
                  <Th>{i18n.t("auto.AdminGeo.derniere_ouverture", "Dernière ouverture")}</Th>
                  <Th>{i18n.t("auto.AdminGeo.page", "Page")}</Th>
                </Tr>
              </Thead>
              <Tbody>
                {displayedRecentVisitors.slice(0, visitLimit).map((visit, index) => {
                  const place = getVisitLocationDisplay(visit);
                  return (
                    <Tr key={`${visit.visitorId || visit.uid || visit.id || "visit"}-${visit.lastSeenAt || visit.firstSeenAt || ""}-${index}`}>
                      <Td maxW="260px">
                        <Text fontWeight="600" noOfLines={1}>{visit.personName || "Visiteur anonyme"}</Text>
                        <Text fontSize="xs" color={theme.mutedText} noOfLines={1}>
                          {visit.email || visit.uid || visit.visitorId || "—"}
                        </Text>
                      </Td>
                      <Td>
                        <Text>{place.label}</Text>
                        {Number.isFinite(visit.lat) && Number.isFinite(visit.lng) && !(visit.lat === 0 && visit.lng === 0) && <Button size="xs" mt={1} onClick={() => { setMapFocus({ lat: visit.lat, lon: visit.lng, visit, requestId: Date.now() }); mapRef.current?.getContainer().scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>Voir le point relevé</Button>}
                        {place.detail ? (
                          <Text fontSize="xs" color={theme.mutedText}>
                            {place.detail}
                          </Text>
                        ) : null}
                      </Td>
                      <Td>{formatDateTime(visit.lastSeenAt || visit.firstSeenAt) || "—"}</Td>
                      <Td maxW="260px">
                        <Text noOfLines={1}>{String(visit.pathLast || visit.pathFirst || "—").split(/[?#]/)[0]}</Text>
                      </Td>
                    </Tr>
                  );
                })}
                {displayedRecentVisitors.length === 0 && (
                  <Tr>
                    <Td colSpan={4} color={theme.mutedText}>Aucune visite enregistrée sur cette période.</Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
          </Box>
        </CardBody>
      </Card>

      {/* ------------------------------ Carte 2D ------------------------------ */}
      <Card>
        <CardHeader p={{ base: 4, md: 6 }}>
          <HStack justify="space-between" align="center" flexWrap="wrap" gap={2}>
            <Heading size="md" fontSize={{ base: "lg", md: "xl" }}>{i18n.t("auto.AdminGeo.carte", "Carte —")} Positions enregistrées ({windowLabel})
            </Heading>
            <HStack flexWrap="wrap" gap={2}>
            <Button
              size="sm"
              variant="outline"
              isDisabled={!mapBoundsPoints.length}
              onClick={() => setMapRecenterRequest((value) => value + 1)}
            >Recentrer la carte</Button>

            </HStack>
          </HStack>
        </CardHeader>

        <CardBody p={{ base: 3, md: 6 }}>
          {enriching && <Progress value={progress} size="sm" mb={3} />}
            <Text fontSize="sm" mb={3}>Touchez un point pour consulter les visites{isMobileMap ? " sous la carte" : ""}. Le nombre indique les personnes distinctes regroupées.</Text>
            <Box w="100%" h={{ base: "340px", md: "480px" }} borderRadius="lg" overflow="hidden">
              <MapContainer
                ref={mapRef}
                style={{ width: "100%", height: "100%", background: "#c5ddec" }}
                center={[20, 0]}
                zoom={2}
                minZoom={2}
                worldCopyJump
                preferCanvas
              >
                <LocalMapBackground />
                <FitToMarkers points={mapBoundsPoints} requestKey={mapFitRequestKey} pending={false} />
                <MapZoomListener onZoomChange={handleMapZoomChange} />
                <MapFocusController target={mapFocus} markerRefs={markerRefs} />
                {mapFocus?.visit && Number.isFinite(mapFocus.visit.accuracy) && mapFocus.visit.accuracy > 0 &&
                  <Circle center={[mapFocus.lat, mapFocus.lon]} radius={mapFocus.visit.accuracy} pathOptions={{ color: '#805ad5', fillOpacity: 0.1 }} />}
                {renderedMapPoints.map(point => {
                  const people = new Map(point.members.map(member => [member.uid || member.visitorId || member.id, member]));
                  return <CircleMarker key={point.clusterId} center={[point.lat, point.lon]} radius={point.isCluster ? 16 : 8}
                    bubblingMouseEvents={false}
                    eventHandlers={{ click: () => { if (isMobileMap) { setMobilePoint(point); setExpandedHistory(null); setHistoryLimit(20); setPeopleLimit(10); } }, popupopen: () => { setOpenPointId(point.clusterId); setExpandedHistory(null); setHistoryLimit(20); setPeopleLimit(10); } }}
                    pathOptions={{ color: '#6b46c1', fillColor: '#805ad5', fillOpacity: 0.95, weight: 2 }}>
                    {point.isCluster ? <Tooltip permanent direction="center" className="geo-cluster-count" opacity={1}>{people.size}</Tooltip>
                      : <Tooltip>{point.personName || 'Visiteur'} · Position enregistrée</Tooltip>}
                    {!isMobileMap && <Popup minWidth={240} maxWidth={360}>
                      {openPointId === point.clusterId && renderPointDetails(point)}
                    </Popup>}
                  </CircleMarker>;
                })}
              </MapContainer>
            </Box>
            {isMobileMap && mobilePoint && <Box ref={mobileDetailsRef} scrollMarginTop="90px" mt={4} p={4} borderWidth="1px" borderRadius="lg" bg={theme.pageBg} role="region" aria-label="Détails des positions sélectionnées">
              <HStack justify="space-between" align="start" mb={3}>
                <Heading size="sm">Détails des positions</Heading>
                <Button size="sm" minH="44px" variant="outline" onClick={() => setMobilePoint(null)}>Fermer</Button>
              </HStack>
              {renderPointDetails(mobilePoint, true)}
            </Box>}
        </CardBody>
      </Card>

      {/* Tableau Top villes */}
      <Card>
        <CardHeader>
          <Stack direction={{ base: "column", md: "row" }} justify="space-between" align={{ base: "start", md: "center" }} spacing={3}>
            <Heading size="md">{i18n.t("auto.AdminGeo.top_villes", "Top villes")}</Heading>
            <Button
              size="sm"
              {...theme.primaryButtonProps}
              onClick={() => enrichMissingCoords("manual")}
              isLoading={enriching}
              loadingText={i18n.t("auto.AdminGeo.enrichissement", "Enrichissement…")}
            >Compléter les villes</Button>
            <Tag>
              {metricLabelUi} • {windowLabel} • {visibleCities.length} ville(s)
            </Tag>
          </Stack>
        </CardHeader>

        <CardBody>
          <SimpleGrid display={{ base: "grid", lg: "none" }} columns={{ base: 1, md: 2 }} spacing={3}>
            {visibleCities.slice(0, 50).map((c) => {
              const last = lastVisitByGeoId[c.geoId];
              const hasCoords = measuredPoints.some(p => makeGeoId(p.country, p.city) === c.geoId);
              return (
                <Box key={c.geoId} borderWidth="1px" borderRadius="lg" p={4} minW={0} overflowWrap="anywhere">
                  <HStack justify="space-between"><Text fontWeight="600" dir="auto">{c.city}</Text><Tag flexShrink={0}>{c.country}</Tag></HStack>
                  <Text mt={2}><Text as="span" fontWeight="600">{c.value}</Text> {metricLabelUi.toLowerCase()}</Text>
                  <Text fontSize="sm" color={theme.mutedText} mt={2}>Dernière visite : {formatDateTime(last?.lastSeenAt) || "—"}</Text>
                  <Text fontSize="sm" color={theme.mutedText}>{isValidMapPoint(c) ? `${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}` : "Coordonnées à compléter"}</Text>
                  <Button size="sm" variant="outline" mt={3} w="full" isDisabled={!hasCoords} onClick={() => focusCityOnMap(c)}>Voir sur la carte</Button>
                </Box>
              );
            })}
            {!visibleCities.length && <Text>Aucune donnée.</Text>}
          </SimpleGrid>
          <Box display={{ base: "none", lg: "block" }} overflowX="auto">
          <Table size="sm" variant="striped">
            <Thead>
              <Tr>
                <Th>{i18n.t("auto.AdminGeo.ville", "Ville")}</Th>
                <Th>{i18n.t("auto.AdminGeo.pays", "Pays")}</Th>
                <Th isNumeric>
                  {metric === "pv"
                    ? "Visites"
                    : (windowKey === "all" ? "Uniques (toujours)" : "Visiteurs uniques")}
                </Th>
                <Th>{i18n.t("auto.ClubDashboard.derniere_visite", "Dernière visite")}</Th>
                <Th>{i18n.t("auto.AdminGeo.coordonnees", "Coordonnées")}</Th>
              </Tr>
            </Thead>
            <Tbody>
              {visibleCities.slice(0, 50).map((c) => {
                const last = lastVisitByGeoId[c.geoId];
                const lastLabel = formatDateTime(last?.lastSeenAt) || (last ? `${pad2(last.lastHour)}h` : "");
                const hasPoint = measuredPoints.some(p => makeGeoId(p.country, p.city) === c.geoId);
                return (
                  <Tr
                    key={c.geoId}
                    cursor={hasPoint ? "pointer" : "default"}
                    _hover={hasPoint ? { bg: "blue.50" } : undefined}
                    tabIndex={hasPoint ? 0 : undefined}
                    onClick={() => focusCityOnMap(c)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") focusCityOnMap(c);
                    }}
                    aria-label={hasPoint ? `Afficher ${c.city} sur la carte` : `${c.city} : aucune position enregistrée sur cette période`}
                  >
                    <Td>{c.city}</Td>
                    <Td>{c.country}</Td>
                    <Td isNumeric>{c.value}</Td>
                    <Td>
                      {last
                        ? (
                          <Text as="span">
                            {lastLabel}
                          </Text>
                        )
                        : <Text as="span" color="gray.500">—</Text>}
                    </Td>
                    <Td>
                      {typeof c.lat === "number" && typeof c.lon === "number"
                        ? `${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}`
                        : <Text as="span" color="gray.500">{i18n.t("auto.AdminGeo.a_geocoder", "— à géocoder —")}</Text>}
                    </Td>
                  </Tr>
                );
              })}
              {visibleCities.length === 0 && (
                <Tr><Td colSpan={5} color="gray.500">{i18n.t("programView.noData", "Aucune donnée.")}</Td></Tr>
              )}
            </Tbody>
          </Table>
          </Box>

          <Text fontSize="sm" color={theme.mutedText} mt={4}>Cliquez sur une ville pour la situer sur la carte. Les dernières visites indiquées correspondent à la période sélectionnée. Jusqu’à 50 villes sont affichées.</Text>
          <Box as="details" mt={3} fontSize="sm" color={theme.mutedText}>
          <Box as="summary" cursor="pointer">Comprendre les données</Box>
          <Stack spacing={2} mt={3} overflowWrap="anywhere">
            <Text color="gray.500" fontSize="sm">Les villes associées après coup sont complétées à partir des visites disponibles (jusqu’à 120 par jour). Leurs compteurs peuvent être partiels pour les anciennes périodes.</Text>
            <Text color="gray.500" fontSize="sm">{i18n.t("auto.AdminGeo.l_enrichissement_ecrit", "L’enrichissement écrit")}<code>{i18n.t("auto.AdminGeo.lat", "lat")}</code>/<code>{i18n.t("auto.AdminGeo.lon", "lon")}</code>{i18n.t("auto.AdminGeo.dans", "dans")}<code>{i18n.t("auto.AdminGeo.analytics_geo", "analytics_geo")}</code>{i18n.t("auto.AdminGeo.une_fois_pour_toutes", "(une fois pour toutes).")}</Text>
            <Text color="gray.500" fontSize="sm">{i18n.t("auto.AdminGeo.aujourd_hui_7j_30j_utilisent", "Aujourd’hui/7j/30j utilisent")}<code>{i18n.t("auto.AdminGeo.analytics_geo_daily", "analytics_geo_daily")}</code>{i18n.t("auto.AdminGeo.pv", "(PV +")}<code>{i18n.t("auto.AdminGeo.uniquevisitors", "uniqueVisitors")}</code>{i18n.t("auto.AdminGeo.par_ville_et_par_jour", "par ville et par jour).")}</Text>
            <Text color="gray.500" fontSize="sm">{i18n.t("auto.AdminGeo.toujours_utilise", "Toujours utilise")}<code>{i18n.t("auto.AdminGeo.analytics_geo_pv", "analytics_geo.pv")}</code>{i18n.t("auto.AdminGeo.et", "et")}<code>{i18n.t("auto.AdminGeo.analytics_geo_users", "analytics_geo.users")}</code>{i18n.t("auto.AdminGeo.uniques_all_time_par_ville", "(uniques all-time par ville).")}</Text>
            <Text color="gray.500" fontSize="sm">{i18n.t("auto.AdminGeo.heures_aujourd_hui_utilisent", "Heures (aujourd’hui) utilisent")}<code>{i18n.t("auto.AdminGeo.analytics_geo_hourly", "analytics_geo_hourly")}</code>{i18n.t("auto.AdminGeo.pv", "(PV +")}<code>{i18n.t("auto.AdminGeo.uniquevisitors", "uniqueVisitors")}</code>{i18n.t("auto.AdminGeo.par_ville_et_par_heure", "par ville et par heure).")}</Text>
          </Stack>
          </Box>
        </CardBody>
      </Card>
      </VStack>
    </Box>
  );
}
