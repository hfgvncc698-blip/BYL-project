// src/pages/AdminCoach.jsx
import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  Box,
  Heading,
  Text,
  Card,
  CardHeader,
  CardBody,
  SimpleGrid,
  Badge,
  HStack,
  VStack,
  Divider,
  Button,
  Table,
  Tbody,
  Tr,
  Th,
  Td,
  Tag,
  Icon,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Alert,
  AlertIcon,
  useToast,
  Input,
  Select,
  FormControl,
  FormLabel,
  Wrap,
  WrapItem,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
} from "@chakra-ui/react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  doc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import {
  MdOpenInNew,
  MdArrowBack,
  MdPlaylistAdd,
  MdDelete,
  MdBlock,
  MdEdit,
  MdRefresh,
  MdPayment,
  MdReceipt,
  MdPeople,
  MdFitnessCenter,
  MdLockReset,
  MdManageAccounts,
  MdSend,
  MdCheckCircle,
  MdCancel,
  MdReport,
} from "react-icons/md";
import AdminAccessSummary from "../components/admin/AdminAccessSummary";
import { LastOpeningDetails, LastOpeningMapButton, useLastOpeningLocation } from "../components/admin/LastOpeningLocation";
import AdminProfileActions, { openAdminProfileTab } from "../components/admin/AdminProfileActions";
import AppLoading from "../components/ui/AppLoading";
import { useAppTheme } from "../styles/appTheme";
import { getAuthHeaders } from "../utils/authHeaders";
import { getApiBase } from "../utils/apiBase";
import { getProPlanAccess } from "../utils/proPlanAccess";
import i18n from "../i18n/index";

const AdminClientEmailPanel = lazy(() => import("../components/admin/AdminClientEmailPanel"));

function toLocale(v) {
  const d = v?.toDate
    ? v.toDate()
    : typeof v === "string" || typeof v === "number"
    ? new Date(v)
    : null;
  return d ? d.toLocaleString() : "—";
}

const toMillis = (v) => {
  const d = v?.toDate
    ? v.toDate()
    : typeof v === "string" || typeof v === "number"
    ? new Date(v)
    : null;
  return d && !Number.isNaN(d.getTime()) ? d.getTime() : 0;
};

const lastVisitAfterCreation = (createdAt, ...values) => {
  const createdMs = toMillis(createdAt);
  for (const value of values) {
    const visitMs = toMillis(value);
    if (!visitMs) continue;
    if (!createdMs || visitMs >= createdMs - 60 * 1000) return value;
  }
  return null;
};

function formatLocation(location) {
  const city = String(location?.city || "").trim();
  const country = String(location?.country || "").trim().toUpperCase();
  return [city, country].filter(Boolean).join(", ") || "—";
}

function toDatetimeLocal(v) {
  const d = v?.toDate
    ? v.toDate()
    : typeof v === "string" || typeof v === "number"
    ? new Date(v)
    : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function moneyMinor(value, currency = "eur") {
  const amount = Number(value || 0) / 100;
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: String(currency || "eur").toUpperCase(),
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${String(currency || "eur").toUpperCase()}`;
  }
}

function pickName(obj, fallback = "—") {
  const a = `${obj?.firstName || ""} ${obj?.lastName || ""}`.trim();
  if (a) return a;
  const b = `${obj?.prenom || ""} ${obj?.nom || ""}`.trim();
  if (b) return b;
  const c = `${obj?.displayName || ""}`.trim();
  if (c) return c;
  return fallback;
}

function pickProgramName(program = {}, fallback = "Programme") {
  return String(
    program.nomProgramme ||
      program.programName ||
      program.nom ||
      program.name ||
      program.titre ||
      program.title ||
      program.objectif ||
      fallback
  ).trim() || fallback;
}

async function readJsonResponse(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

function getAccessMeta(user) {
  const rawStatus = String(user?.subscriptionStatus || "").toLowerCase();
  const status = rawStatus || (user?.hasActiveSubscription ? "active" : "free");

  if (status === "trialing") {
    return { status, color: "purple", label: "Période d’essai", paidActive: false };
  }
  if (status === "active") {
    return { status, color: "green", label: "Abonnement payant actif", paidActive: true };
  }
  if (status === "past_due" || status === "unpaid") {
    return { status, color: "orange", label: "Paiement en retard", paidActive: false };
  }
  if (status === "canceled" || status === "cancelled") {
    return { status: "canceled", color: "red", label: "Accès annulé", paidActive: false };
  }
  return { status: status || "free", color: "gray", label: "Free", paidActive: false };
}

function quotaFromMetadata(metadata, key, fallback) {
  if (!metadata || !Object.prototype.hasOwnProperty.call(metadata, key)) return fallback;
  const raw = String(metadata[key] ?? "").trim().toLowerCase();
  if (!raw || ["null", "unlimited", "illimite", "illimité"].includes(raw)) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : fallback;
}

function subscriptionAccessFor(user = {}, stripeInfo = null) {
  const priceMetadata = stripeInfo?.subscription?.price?.metadata || {};
  const subscriptionMetadata = stripeInfo?.subscription?.metadata || {};
  const metadata = { ...priceMetadata, ...subscriptionMetadata };
  const isUnconfiguredTrial =
    String(user.subscriptionStatus || "").toLowerCase() === "trialing" &&
    !user.packageKey &&
    !user.proAccess?.packageKey &&
    !metadata.packageKey;
  const packageKey = metadata.packageKey || user.packageKey || user.proAccess?.packageKey || "complete";
  const packageTier = metadata.packageTier || user.packageTier || user.proAccess?.packageTier || (isUnconfiguredTrial ? "unlimited" : undefined);
  const plan = getProPlanAccess(packageKey, packageTier);
  return {
    ...plan,
    clientLimit: quotaFromMetadata(metadata, "clientLimit", plan.clientLimit),
    proLimit: quotaFromMetadata(metadata, "proLimit", plan.proLimit),
    storageLimitGb: quotaFromMetadata(
      metadata,
      "storageLimitGb",
      user.subscriptionStorageLimitGb ?? user.proAccess?.storageLimitGb ?? user.storageLimitGb ?? null
    ),
    sourceLabel: stripeInfo?.subscription?.price
      ? "abonnement Stripe"
      : isUnconfiguredTrial
        ? "essai complet"
        : "offre enregistrée",
  };
}

function invoiceStatusLabel(status) {
  const s = String(status || "").toLowerCase();
  if (s === "draft") return "Brouillon";
  if (s === "open") return "À payer";
  if (s === "paid") return "Payée";
  if (s === "void") return "Annulée";
  if (s === "uncollectible") return "Impayée";
  return status || "—";
}

function buildLocalBillingInfo(user, fallbackReason = "stripe-unavailable") {
  const accessMeta = getAccessMeta(user);
  return {
    stripeAvailable: false,
    fallbackReason,
    customer: user?.stripeCustomerId ? { id: user.stripeCustomerId } : null,
    subscription: user?.stripeSubscriptionId
      ? {
          id: user.stripeSubscriptionId,
          status: accessMeta.status,
          startedAt: user.trialStartedAt || null,
          currentPeriodEnd: user.nextInvoiceAt || user.trialEndsAt || user.trialEnd || null,
        }
      : null,
    firestore: {
      stripeCustomerId: user?.stripeCustomerId || null,
      stripeSubscriptionId: user?.stripeSubscriptionId || null,
      subscriptionStatus: accessMeta.status,
      hasActiveSubscription: accessMeta.paidActive,
      trialStartedAt: user?.trialStartedAt || null,
      trialEndsAt: user?.trialEndsAt || user?.trialEnd || null,
      nextInvoiceAt: user?.nextInvoiceAt || null,
    },
    invoices: [],
    hasPaymentDelay: false,
    amountDue: 0,
    amountDueLabel: moneyMinor(0, "eur"),
  };
}

function normalizeOrigin(p) {
  return String(p?.origine || p?.origin || p?.source || "").toLowerCase();
}

function isAutoProgram(p) {
  const o = normalizeOrigin(p);
  return (
    o.includes("auto") ||
    o.includes("questionnaire") ||
    o.includes("generated") ||
    p?.isAuto === true ||
    p?.auto === true
  );
}

function getProgramOpenPath(p) {
  // adapte si tes routes diffèrent
  if (isAutoProgram(p)) return `/auto-program-preview/${p.id}`;
  return `/programmes/${p.id}`;
}

export default function AdminCoach() {
  const { id } = useParams(); // uid coach
  const lastOpening = useLastOpeningLocation(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const theme = useAppTheme();
  const cardBg = theme.surfaceBg;
  const borderCol = theme.borderColor;
  const softBg = theme.surfaceSoft;
  const muted = theme.mutedText;
  const adminPageSx = {
    ".chakra-card": {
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
    ".chakra-tabs__tablist": { border: 0, bg: theme.surfaceSoft, borderRadius: 'full', p: 1, gap: 1 },
    ".chakra-tabs__tab": { border: 0, borderRadius: 'full', fontWeight: 600, px: 5 },
    ".chakra-tabs__tab[aria-selected=true]": {
      bg: theme.surfaceBg,
      borderColor: theme.borderColor,
      color: theme.textColor,
    },
  };

  const [adminTab, setAdminTab] = useState(searchParams.get("tab") === "emails" ? 5 : 0);
  const [loading, setLoading] = useState(true);
  const [loadedProfileId, setLoadedProfileId] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [userData, setUserData] = useState(null); // users/:id (si existe)
  const [coachData, setCoachData] = useState(null); // coachs/:id (si existe)
  const [clients, setClients] = useState([]); // clients créés par le coach
  const [programs, setPrograms] = useState([]); // programmes créés par le coach
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Stripe
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeInfo, setStripeInfo] = useState(null);
  const [invoiceAmount, setInvoiceAmount] = useState("29.00");
  const [invoiceCurrency, setInvoiceCurrency] = useState("eur");
  const [invoiceDesc, setInvoiceDesc] = useState("Facture manuelle (admin)");
  const [invoicePriceId, setInvoicePriceId] = useState("");
  const [stripePrices, setStripePrices] = useState([]);
  const [pricesLoading, setPricesLoading] = useState(false);
  const [sendEmail, setSendEmail] = useState("yes");
  const [trialEndInput, setTrialEndInput] = useState("");
  const [accessStatus, setAccessStatus] = useState("free");
  const [accessPackage, setAccessPackage] = useState("complete");
  const [clientLimitInput, setClientLimitInput] = useState("");
  const [proLimitInput, setProLimitInput] = useState("1");
  const [storageLimitGbInput, setStorageLimitGbInput] = useState("");
  const [invoiceActionBusy, setInvoiceActionBusy] = useState("");

  const [deletionPlan, setDeletionPlan] = useState(null);
  const [deletionReport, setDeletionReport] = useState(null);
  const [deletionError, setDeletionError] = useState("");
  const [deletionConfirmation, setDeletionConfirmation] = useState("");

  const [busy, setBusy] = useState({
    portal: false,
    reconcile: false,
    createInvoice: false,
    deleteCoach: false,
    cancelAccess: false,
    editTrial: false,
    resetPassword: false,
    setAccess: false,
    setEntitlements: false,
  });

  useEffect(() => {
    if (!userData) return;
    const subscribed = subscriptionAccessFor(userData, stripeInfo);
    const manual = userData.manualEntitlements === true;
    setAccessStatus(userData.subscriptionStatus || (userData.hasActiveSubscription ? "active" : "free"));
    setTrialEndInput(toDatetimeLocal(userData.trialEndsAt || userData.trialEnd));
    setAccessPackage(manual
      ? (userData.packageKey || userData.proAccess?.packageKey || subscribed.packageKey)
      : subscribed.packageKey);
    const currentClientLimit = manual
      ? (userData.clientLimit ?? userData.proAccess?.clientLimit)
      : subscribed.clientLimit;
    const currentProLimit = manual
      ? (userData.proLimit ?? userData.proAccess?.proLimit)
      : subscribed.proLimit;
    const currentStorageLimit = manual
      ? userData.storageLimitGb
      : subscribed.storageLimitGb;
    setClientLimitInput(currentClientLimit == null ? "" : String(currentClientLimit));
    setProLimitInput(currentProLimit == null ? "" : String(currentProLimit));
    setStorageLimitGbInput(currentStorageLimit == null ? "" : String(currentStorageLimit));
  }, [stripeInfo, userData]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      setLoading(true);
      setDetailsLoading(true);
      setError("");
      setUserData(null);
      setCoachData(null);
      setClients([]);
      setPrograms([]);
      setStripeInfo(null);

      try {
        const [uSnap, cSnap] = await Promise.all([
          getDoc(doc(db, "users", id)),
          getDoc(doc(db, "coachs", id)),
        ]);
        if (!mounted) return;
        if (uSnap.exists()) setUserData({ id, ...(uSnap.data() || {}) });
        if (cSnap.exists()) setCoachData({ id, ...(cSnap.data() || {}) });
        setLoadedProfileId(id);
        setLoading(false);

        // 3) clients créés par ce coach (createdBy == uid)
        let cl = [];
        try {
          const qC = query(
            collection(db, "clients"),
            where("createdBy", "==", id),
            orderBy("createdAt", "desc"),
            limit(200)
          );
          const cs = await getDocs(qC);
          cs.forEach((d) => cl.push({ id: d.id, ...(d.data() || {}) }));
        } catch {
          const qC = query(collection(db, "clients"), where("createdBy", "==", id));
          const cs = await getDocs(qC);
          cs.forEach((d) => cl.push({ id: d.id, ...(d.data() || {}) }));
        }
        if (!mounted) return;
        setClients(cl);

        // 4) programmes créés par ce coach (createdBy == uid) (fallback coachId/coachUid)
        let pr = [];
        const tryQueries = [
          () =>
            query(
              collection(db, "programmes"),
              where("createdBy", "==", id),
              orderBy("createdAt", "desc"),
              limit(200)
            ),
          () =>
            query(
              collection(db, "programmes"),
              where("coachId", "==", id),
              orderBy("createdAt", "desc"),
              limit(200)
            ),
          () =>
            query(
              collection(db, "programmes"),
              where("coachUid", "==", id),
              orderBy("createdAt", "desc"),
              limit(200)
            ),
        ];

        let got = false;
        for (const buildQ of tryQueries) {
          if (got) break;
          try {
            const ps = await getDocs(buildQ());
            ps.forEach((d) => pr.push({ id: d.id, ...(d.data() || {}) }));
            if (pr.length) got = true;
          } catch {
            // ignore, try next
          }
        }

        if (!pr.length) {
          // fallback sans orderBy (si index manquant)
          try {
            const ps = await getDocs(query(collection(db, "programmes"), where("createdBy", "==", id)));
            ps.forEach((d) => pr.push({ id: d.id, ...(d.data() || {}) }));
          } catch {}
        }

        if (!mounted) return;
        setPrograms(pr);

        if (!uSnap.exists() && !cSnap.exists()) {
          setError("Aucun document trouvé : ni users/{id} ni coachs/{id}.");
        }
      } catch (e) {
        if (!mounted) return;
        console.error("AdminCoach error:", e);
        setError("Erreur de chargement du coach.");
      } finally {
        if (mounted) { setLoadedProfileId(id); setLoading(false); setDetailsLoading(false); }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [id, reloadTick]);

  const titleName = useMemo(() => {
    return pickName(userData || coachData || {}, id);
  }, [userData, coachData, id]);

  const email = userData?.email || coachData?.email || "—";
  const role = userData?.role || "coach";
  const emailAudience =
    role === "club" || userData?.accountType === "club_owner" || userData?.clubRole === "owner"
      ? "club"
      : "coach";

  const subscriptionBadge = useMemo(() => {
    if (!userData) return null;
    return getAccessMeta(userData);
  }, [userData]);


  // Display saved entitlements, never unsaved form values.
  const savedClientLimit = useMemo(() => {
    if (!userData) return undefined;
    if (userData.manualEntitlements === true) {
      return userData.clientLimit ?? userData.proAccess?.clientLimit ?? null;
    }
    return subscriptionAccessFor(userData, stripeInfo).clientLimit;
  }, [userData, stripeInfo]);
  const openCapacity = () => openAdminProfileTab(setAdminTab, 7);

  const lastActivityValue = useMemo(
    () =>
      lastVisitAfterCreation(
        userData?.createdAt || coachData?.createdAt,
        userData?.lastVisitAt,
        userData?.lastLoginAt,
        userData?.lastSeenAt,
        userData?.lastActivityAt,
        userData?.lastActiveAt,
        userData?.location?.updatedAt,
        coachData?.lastVisitAt,
        coachData?.lastLoginAt,
        coachData?.lastSeenAt,
        coachData?.lastActivityAt,
        coachData?.lastActiveAt,
        coachData?.location?.updatedAt
      ),
    [coachData, userData]
  );
  const lastActivityLocation = formatLocation(userData?.location || coachData?.location);

  // --- Stripe actions (identiques à AdminClient)
  const openStripePortal = async () => {
    setBusy((s) => ({ ...s, portal: true }));
    try {
      const r = await fetch(`${getApiBase()}/payments/create-stripe-portal-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        credentials: "include",
        body: JSON.stringify({
          userId: userData?.id || id,
          email,
          returnUrl: window.location.href,
        }),
      });
      const data = await readJsonResponse(r);
      if (!r.ok) throw new Error(data?.error || "portal-error");
      if (data?.stripeAvailable === false) {
        toast({ title: i18n.t("auto.AdminCoach.stripe", "Stripe"), description: data?.error || "Stripe non configuré.", status: "warning", duration: 5000, isClosable: true });
        return;
      }
      if (data?.url) window.open(data.url, "_blank", "noopener,noreferrer");
      else throw new Error("no-url");
    } catch (e) {
      toast({ title: i18n.t("auto.AdminCoach.stripe_portal", "Stripe portal"), description: e.message || "Erreur", status: "error", duration: 5000, isClosable: true });
    } finally {
      setBusy((s) => ({ ...s, portal: false }));
    }
  };

  const reconcileStripe = async () => {
    setBusy((s) => ({ ...s, reconcile: true }));
    try {
      const r = await fetch(`${getApiBase()}/payments/admin/reconcile`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        credentials: "include",
        body: JSON.stringify({ uid: userData?.id || id, email }),
      });
      const data = await readJsonResponse(r);
      if (!r.ok) throw new Error(data?.error || "reconcile-error");
      toast({ title: i18n.t("auto.AdminCoach.reconcile", "Reconcile"), description: `OK — status: ${data?.status || "?"}`, status: "success", duration: 3500, isClosable: true });
    } catch (e) {
      toast({ title: i18n.t("auto.AdminCoach.reconcile", "Reconcile"), description: e.message || "Erreur", status: "error", duration: 5000, isClosable: true });
    } finally {
      setBusy((s) => ({ ...s, reconcile: false }));
    }
  };

  const refreshStripe = async ({ silent = false } = {}) => {
    setStripeLoading(true);
    try {
      const params = new URLSearchParams({
        uid: userData?.id || id,
        email: email === "—" ? "" : email,
      });
      const r = await fetch(`${getApiBase()}/payments/admin/billing-summary?${params.toString()}`, {
        headers: { ...(await getAuthHeaders()) },
        credentials: "include",
      });
      const data = await readJsonResponse(r);
      if (!r.ok) throw new Error(data?.error || "summary-error");
      setStripeInfo(data);
    } catch (e) {
      setStripeInfo(buildLocalBillingInfo(userData, e.message || "summary-error"));
      if (!silent) {
        toast({
          title: i18n.t("auto.ClubDashboard.stripe_indisponible", "Stripe indisponible"),
          description: i18n.t("auto.AdminCoach.j_affiche_les_infos_firestore_disponibles_redemarr", "J’affiche les infos Firestore disponibles. Redémarre le backend ou vérifie la clé Stripe pour les factures réelles."),
          status: "warning",
          duration: 7000,
          isClosable: true,
        });
      }
    } finally {
      setStripeLoading(false);
    }
  };

  useEffect(() => {
    if (loading || !userData) return;
    refreshStripe({ silent: true });
  }, [loading, userData?.id]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setPricesLoading(true);
      try {
        const r = await fetch(`${getApiBase()}/payments/admin/prices`, {
          headers: { ...(await getAuthHeaders()) },
          credentials: "include",
        });
        const data = await readJsonResponse(r);
        if (!r.ok) throw new Error(data?.error || "prices-error");
        if (mounted) setStripePrices(Array.isArray(data?.prices) ? data.prices : []);
      } catch (e) {
        if (mounted) setStripePrices([]);
        console.warn("[AdminCoach] Stripe prices unavailable:", e?.message || e);
      } finally {
        if (mounted) setPricesLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleInvoicePriceChange = (value) => {
    setInvoicePriceId(value);
    const price = stripePrices.find((item) => item.id === value);
    if (!price) return;
    setInvoiceAmount(String((Number(price.unitAmount || 0) / 100).toFixed(2)));
    setInvoiceCurrency(String(price.currency || "eur").toLowerCase());
    setInvoiceDesc(price.productName || price.nickname || price.id);
  };

  const createInvoice = async () => {
    setBusy((s) => ({ ...s, createInvoice: true }));
    try {
      const r = await fetch(`${getApiBase()}/payments/admin/create-invoice`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        credentials: "include",
        body: JSON.stringify({
          uid: userData?.id || id,
          email,
          amount: Number(String(invoiceAmount || "0").replace(",", ".")),
          currency: String(invoiceCurrency || "eur").toLowerCase(),
          description: invoiceDesc || "Facture manuelle (admin)",
          priceId: invoicePriceId || undefined,
          sendEmail: sendEmail === "yes",
        }),
      });

      const data = await readJsonResponse(r);
      if (!r.ok) throw new Error(data?.error || "invoice-error");

      toast({
        title: data?.emailWarning ? "Facture créée, email non envoyé" : "Facture créée",
        description: data?.invoiceId
          ? `Invoice: ${data.invoiceId}${data?.amountDueLabel ? ` • ${data.amountDueLabel}` : ""}${
              data?.emailWarning ? ` • ${data.emailWarning}` : ""
            }`
          : "OK",
        status: data?.emailWarning ? "warning" : "success",
        duration: data?.emailWarning ? 7000 : 4000,
        isClosable: true,
      });
      refreshStripe({ silent: true });
    } catch (e) {
      toast({
        title: i18n.t("auto.AdminCoach.creer_facture", "Créer facture"),
        description: e.message || "Erreur (normal tant que le backend n’est pas branché)",
        status: "error",
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setBusy((s) => ({ ...s, createInvoice: false }));
    }
  };

  // --- actions sensibles (backend à brancher ensuite)
  const deletionRequest = async (suffix, body) => {
    const response = await fetch(`${getApiBase()}/payments/admin/delete-user${suffix}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
      credentials: "include",
      body: JSON.stringify(body),
    });
    const data = await readJsonResponse(response);
    if (data.report) return data.report;
    if (!response.ok) {
      const messages = {
        "admin-auth-required": "Session administrateur non autorisée. Reconnectez-vous avec votre compte administrateur.",
        "deletion-preview-changed": "Les données ont changé. Fermez cette fenêtre et relancez l’aperçu avant de confirmer.",
        "cannot-delete-current-admin": "Vous ne pouvez pas supprimer votre propre compte administrateur ici.",
        "recursive-delete-unavailable": "Le serveur ne permet pas la suppression complète des sous-collections. Aucune suppression effectuée.",
      };
      throw new Error(messages[data.error] || `Le serveur n’a pas terminé la demande (HTTP ${response.status}). ${typeof data.error === "string" && !data.error.includes("<") ? data.error : "Vérifiez que le backend est à jour et accessible."}`);
    }
    return data;
  };

  const deleteCoach = async () => {
    setBusy((s) => ({ ...s, deleteCoach: true }));
    setDeletionError("");
    setDeletionReport(null);
    setDeletionConfirmation("");
    try {
      const uid = id;
      if (!uid) throw new Error("Ouvrez la page du compte de connexion pour supprimer le compte et ses fiches liées.");
      setDeletionPlan(await deletionRequest("/preview", { uid }));
    } catch (error) {
      toast({ title: "Suppression non lancée", description: error.message, status: "error", duration: 10000, isClosable: true });
    } finally {
      setBusy((s) => ({ ...s, deleteCoach: false }));
    }
  };

  const confirmAccountDeletion = async () => {
    setBusy((s) => ({ ...s, deleteCoach: true }));
    setDeletionError("");
    try {
      const report = await deletionRequest("", { uid: deletionPlan.uid, confirmation: deletionPlan.confirmation });
      setDeletionReport(report);
    } catch (error) {
      setDeletionError(`${error.message} Si la connexion a été interrompue, vérifiez l’état du compte avant de réessayer : une partie de la suppression peut avoir été effectuée.`);
    } finally {
      setBusy((s) => ({ ...s, deleteCoach: false }));
    }
  };

  const cancelAccess = async () => {
    setBusy((s) => ({ ...s, cancelAccess: true }));
    try {
      const r = await fetch(`${getApiBase()}/payments/admin/cancel-subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        credentials: "include",
        body: JSON.stringify({ uid: userData?.id || id, email }),
      });
      const data = await readJsonResponse(r);
      if (!r.ok) throw new Error(data?.error || "cancel-error");
      toast({ title: i18n.t("auto.AdminCoach.acces_coupe", "Accès coupé"), description: i18n.t("auto.AdminCoach.abonnement_annule_acces_mis_a_jour", "Abonnement annulé / accès mis à jour"), status: "success", duration: 4000, isClosable: true });
      setReloadTick((tick) => tick + 1);
    } catch (e) {
      toast({ title: i18n.t("auto.AdminCoach.couper_acces", "Couper accès"), description: e.message || "Endpoint backend non branché", status: "error", duration: 6000, isClosable: true });
    } finally {
      setBusy((s) => ({ ...s, cancelAccess: false }));
    }
  };

  const editTrial = async () => {
    setBusy((s) => ({ ...s, editTrial: true }));
    try {
      const exactTrialEnd = trialEndInput ? new Date(trialEndInput) : null;
      if (!exactTrialEnd || Number.isNaN(exactTrialEnd.getTime())) {
        throw new Error("date de fin invalide");
      }
      if (exactTrialEnd.getTime() <= Date.now()) {
        throw new Error("choisir une date de fin future");
      }
      const r = await fetch(`${getApiBase()}/payments/admin/set-trial`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        credentials: "include",
        body: JSON.stringify({ uid: userData?.id || id, trialEnd: exactTrialEnd.toISOString() }),
      });
      const data = await readJsonResponse(r);
      if (!r.ok) throw new Error(data?.error || "trial-error");
      toast({
        title: i18n.t("auto.AdminCoach.essai_modifie", "Essai modifié"),
        description: data?.trialEnd ? `Fin: ${toLocale(data.trialEnd)}` : "OK",
        status: "success",
        duration: 4000,
        isClosable: true,
      });
      setAccessStatus("trialing");
      setReloadTick((tick) => tick + 1);
    } catch (e) {
      toast({ title: i18n.t("auto.AdminCoach.modifier_essai", "Modifier essai"), description: e.message || "Endpoint backend non branché", status: "error", duration: 6000, isClosable: true });
    } finally {
      setBusy((s) => ({ ...s, editTrial: false }));
    }
  };

  const openInvoiceUrl = (invoice) => {
    const url = invoice?.hostedInvoiceUrl || invoice?.invoicePdf || "";
    if (!url) {
      toast({
        title: i18n.t("auto.AdminCoach.ouvrir_facture", "Ouvrir facture"),
        description: i18n.t("auto.AdminCoach.aucun_lien_stripe_disponible_pour_cette_facture", "Aucun lien Stripe disponible pour cette facture."),
        status: "warning",
        duration: 5000,
        isClosable: true,
      });
      return;
    }
    window.location.assign(url);
  };

  const runInvoiceAction = async (invoice, action) => {
    const invoiceId = invoice?.id;
    if (!invoiceId) return;
    const labels = {
      send: "Renvoyer la facture",
      finalize: "Finaliser la facture",
      mark_paid: "Marquer comme payée",
      mark_uncollectible: "Marquer impayée",
      void: "Annuler la facture",
    };
    if (["mark_paid", "mark_uncollectible", "void"].includes(action)) {
      const ok = window.confirm(`${labels[action]} ${invoice.number || invoiceId} ?`);
      if (!ok) return;
    }
    setInvoiceActionBusy(`${invoiceId}:${action}`);
    try {
      const r = await fetch(`${getApiBase()}/payments/admin/invoice-action`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        credentials: "include",
        body: JSON.stringify({
          uid: userData?.id || id,
          email,
          invoiceId,
          action,
        }),
      });
      const data = await readJsonResponse(r);
      if (!r.ok) throw new Error(data?.error || "invoice-action-error");
      toast({
        title: labels[action] || "Facture mise à jour",
        description: data?.invoice?.number || invoice.number || invoiceId,
        status: "success",
        duration: 4000,
        isClosable: true,
      });
      refreshStripe({ silent: true });
    } catch (e) {
      toast({
        title: labels[action] || "Action facture",
        description: e.message || "Erreur Stripe",
        status: "error",
        duration: 7000,
        isClosable: true,
      });
    } finally {
      setInvoiceActionBusy("");
    }
  };

  const updateAccessStatus = async () => {
    setBusy((s) => ({ ...s, setAccess: true }));
    try {
      const r = await fetch(`${getApiBase()}/payments/admin/set-access`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        credentials: "include",
        body: JSON.stringify({ uid: userData?.id || id, email, status: accessStatus }),
      });
      const data = await readJsonResponse(r);
      if (!r.ok) throw new Error(data?.error || "access-error");
      toast({ title: i18n.t("auto.AdminCoach.acces_mis_a_jour", "Accès mis à jour"), description: `Statut: ${data?.status || accessStatus}`, status: "success", duration: 4000, isClosable: true });
      setReloadTick((tick) => tick + 1);
    } catch (e) {
      toast({ title: i18n.t("auto.AdminCoach.modifier_acces", "Modifier accès"), description: e.message || "Erreur", status: "error", duration: 6000, isClosable: true });
    } finally {
      setBusy((s) => ({ ...s, setAccess: false }));
    }
  };

  const updateEntitlements = async () => {
    setBusy((s) => ({ ...s, setEntitlements: true }));
    try {
      const parseOptionalInteger = (value, label) => {
        if (String(value).trim() === "") return null;
        const parsed = Number(value);
        if (!Number.isInteger(parsed) || parsed < 0) throw new Error(`${label} doit être un entier positif`);
        return parsed;
      };
      const clientLimit = parseOptionalInteger(clientLimitInput, "La limite clients");
      const proLimit = parseOptionalInteger(proLimitInput, "La limite coachs");
      const storageLimitGb = String(storageLimitGbInput).trim() === ""
        ? null
        : parseOptionalInteger(storageLimitGbInput, "Le quota de stockage");
      if (storageLimitGb === 0) throw new Error("Le quota de stockage doit être supérieur à zéro");

      const response = await fetch(`${getApiBase()}/payments/admin/set-entitlements`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        credentials: "include",
        body: JSON.stringify({
          uid: userData?.id || id,
          packageKey: accessPackage,
          clientLimit,
          proLimit,
          storageLimitGb,
        }),
      });
      const data = await readJsonResponse(response);
      if (!response.ok) throw new Error(data?.error || "entitlements-error");
      toast({
        title: "Accès et quotas mis à jour",
        description: `Modules : ${(data.modules || []).join(" + ")} • Clients : ${data.clientLimit ?? "illimité"}`,
        status: "success",
        duration: 4500,
        isClosable: true,
      });
      setReloadTick((tick) => tick + 1);
    } catch (e) {
      toast({ title: "Modifier les accès", description: e.message || "Erreur", status: "error", duration: 6000, isClosable: true });
    } finally {
      setBusy((s) => ({ ...s, setEntitlements: false }));
    }
  };

  const sendResetPassword = async () => {
    setBusy((s) => ({ ...s, resetPassword: true }));
    try {
      if (!email || email === "—") throw new Error("email manquant");
      const response = await fetch(`${getApiBase()}/payments/admin/send-password-reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(await getAuthHeaders()),
        },
        credentials: "include",
        body: JSON.stringify({
          uid: userData?.id || id,
          email,
          lang: userData?.preferredLang || userData?.settings?.defaultLanguage || "fr",
        }),
      });
      const data = await readJsonResponse(response);
      if (!response.ok) throw new Error(data?.error || "password-reset-email-failed");
      toast({ title: i18n.t("auto.AdminCoach.email_envoye", "Email envoyé"), description: i18n.t("auto.AdminCoach.lien_de_reinitialisation_du_mot_de_passe_envoye", "Lien de réinitialisation du mot de passe envoyé."), status: "success", duration: 4000, isClosable: true });
    } catch (e) {
      toast({ title: i18n.t("auto.AdminCoach.mot_de_passe_oublie", "Mot de passe oublié"), description: e.message || "Erreur", status: "error", duration: 6000, isClosable: true });
    } finally {
      setBusy((s) => ({ ...s, resetPassword: false }));
    }
  };

  if (loading || loadedProfileId !== id) {
    return <AppLoading label={i18n.t("auto.AdminCoach.chargement_du_coach", "Chargement du coach...")} />;
  }

  return (
    <Box p={{ base: 4, md: 8 }} bg={theme.pageBg} color={theme.textColor} minH="calc(100vh - 112px)" sx={adminPageSx}>
      <VStack align="stretch" spacing={6} maxW="1680px" mx="auto">
      <HStack justify="space-between" align="start" flexWrap="wrap" gap={3} mb={4}>
        <HStack flexWrap="wrap" gap={2}>
          <Button variant="outline" leftIcon={<Icon as={MdArrowBack} />} onClick={() => navigate("/admin")}>{i18n.t("auto.CoachDashboard.retour_admin", "Retour admin")}</Button>

        </HStack>

        <HStack flexWrap="wrap" gap={2}>
          <Button {...theme.primaryButtonProps} leftIcon={<Icon as={MdPlaylistAdd} />} onClick={() => navigate(`/exercise-bank/program-builder/new?adminCoachId=${id}`)}>{i18n.t("auto.AdminCoach.creer_comme_ce_coach", "Créer comme ce coach")}</Button>
        </HStack>
      </HStack>

      {error && (
        <Alert status="error" borderRadius="lg" mb={4}>
          <AlertIcon />
          {error}
        </Alert>
      )}

      <Card bg={cardBg} backgroundImage="radial-gradient(circle at 15% 0%, rgba(16,185,129,.10), transparent 45%), radial-gradient(circle at 95% 5%, rgba(59,130,246,.15), transparent 55%)" borderRadius="3xl" shadow="sm" border="1px solid" borderColor={borderCol} mb={2}>
        <CardBody>
          <HStack justify="space-between" align="start" flexWrap="wrap" gap={3}>
            <Box minW={{ base: "100%", md: "auto" }}>
              <Heading fontSize={{ base: "2xl", md: "4xl" }} noOfLines={2}>
                {titleName}
              </Heading>
              <Text color={muted} noOfLines={1}>
                {email}
              </Text>

              <Wrap mt={2} spacing={2} align="center" sx={{
                '& .chakra-badge': { display: 'inline-flex', alignItems: 'center', minHeight: '32px', px: 3, py: 1, borderRadius: 'full', fontSize: 'xs', fontWeight: 600, lineHeight: 'short', textTransform: 'none' },
              }}>
                <WrapItem>
                  <Badge colorScheme="cyan">{i18n.t("auto.AdminCoach.role", "rôle:")} {role || "coach"}</Badge>
                </WrapItem>
                {!!subscriptionBadge && (
                  <WrapItem>
                    <Badge colorScheme={subscriptionBadge.color}>{subscriptionBadge.label}</Badge>
                  </WrapItem>
                )}
                <WrapItem>
                  <Badge as="button" type="button" colorScheme="blue" onClick={openCapacity} cursor="pointer" _hover={{ filter: "brightness(0.95)" }} _focusVisible={{ outline: "2px solid", outlineColor: "blue.500", outlineOffset: "2px" }}>
                    {i18n.t("dashboard.stats_total_clients", "Clients")} : {detailsLoading ? "…" : clients.length} / {savedClientLimit === undefined ? "—" : savedClientLimit === null ? i18n.t("adminLayout.unlimited") : savedClientLimit}
                  </Badge>
                </WrapItem>
                <WrapItem>
                  <Badge as="button" type="button" colorScheme="purple" onClick={openCapacity} cursor="pointer" _hover={{ filter: "brightness(0.95)" }} _focusVisible={{ outline: "2px solid", outlineColor: "purple.500", outlineOffset: "2px" }}>
                    {i18n.t("clientsList.table.programs", "Programmes")} : {detailsLoading ? "…" : programs.length}
                  </Badge>
                </WrapItem>
              </Wrap>
            </Box>

            <HStack flexWrap="wrap" gap={2}>
              <Button variant="outline" rightIcon={<Icon as={MdOpenInNew} />} onClick={() => navigate(`/coach-dashboard?adminCoachId=${id}`)}>{i18n.t("auto.AdminCoach.dashboard_en_vue_coach", "Dashboard en vue coach")}</Button>
            </HStack>
          </HStack>

          <Divider my={4} />

          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <Box p={3} bg={softBg} borderRadius="xl" border="1px solid" borderColor={borderCol}>
              <Text fontSize="sm" color={muted}>{i18n.t("clientView.createdOn", "Créé le")}</Text>
              <Text fontWeight="600">{toLocale(userData?.createdAt || coachData?.createdAt)}</Text>
            </Box>

            <Box p={3} bg={softBg} borderRadius="xl" border="1px solid" borderColor={borderCol}>
              <LastOpeningDetails result={lastOpening} />
              <Box mt={3}>
                <LastOpeningMapButton onClick={() => navigate(`/admin/geo?coach=${encodeURIComponent(id)}`)} />
              </Box>
            </Box>

            <Box p={3} bg={softBg} borderRadius="xl" border="1px solid" borderColor={borderCol}>
              <Text fontSize="sm" color={muted}>{i18n.t("auto.AdminCoach.essai_facturation", "Essai / Facturation")}</Text>
              <Text fontWeight="600">{userData ? `Essai fin: ${toLocale(userData.trialEndsAt)}` : "—"}</Text>
              <Text fontSize="sm" color={muted}>
                {userData ? `Prochaine facture: ${toLocale(userData.nextInvoiceAt)}` : ""}
              </Text>
            </Box>
          </SimpleGrid>
        </CardBody>
      </Card>

      <Tabs id="admin-profile-tabs" scrollMarginTop="90px" variant="enclosed" colorScheme="blue" index={adminTab} onChange={setAdminTab} isLazy lazyBehavior="keepMounted">
        <TabList flexWrap="wrap">
          <Tab>{i18n.t("auto.AdminCoach.resume", "Résumé")}</Tab>
          <Tab>{i18n.t("dashboard.stats_total_clients", "Clients")}</Tab>
          <Tab>{i18n.t("clientsList.table.programs", "Programmes")}</Tab>
          <Tab>{i18n.t("nutritionCoach.table.actions", "Actions")}</Tab>
          <Tab>{i18n.t("auto.AdminCoach.stripe", "Stripe")}</Tab>
          <Tab>E-mails</Tab>
          <Tab>{i18n.t("auto.AdminCoach.donnees_brutes", "Données brutes")}</Tab>
          <Tab>{i18n.t("adminLayout.capacity")}</Tab>
        </TabList>

        <TabPanels>
          {/* Résumé */}
          <TabPanel px={0}>
            <VStack align="stretch" spacing={5} mb={5}>



      <AdminProfileActions items={[
        { label: i18n.t('dashboard.stats_total_clients', 'Clients'), value: detailsLoading ? "…" : clients.length, icon: MdPeople, color: 'blue.500', onClick: () => openAdminProfileTab(setAdminTab, 1) },
        { label: i18n.t('clientsList.table.programs', 'Programmes'), value: detailsLoading ? "…" : programs.length, icon: MdFitnessCenter, color: 'purple.500', onClick: () => openAdminProfileTab(setAdminTab, 2) },
        { label: i18n.t('adminLayout.manageAccount'), icon: MdManageAccounts, color: 'teal.500', onClick: () => openAdminProfileTab(setAdminTab, 3) },
        { label: i18n.t('auto.AdminEmails.emails', 'E-mails'), icon: MdSend, onClick: () => openAdminProfileTab(setAdminTab, 5) },
      ]} />
      <AdminAccessSummary uid={id} account={userData} profile={coachData} onEmails={() => openAdminProfileTab(setAdminTab, 5)} onAccess={() => openAdminProfileTab(setAdminTab, 3)} />
      {clients.length > 0 && <Box as="details" {...theme.cardProps} p={5}>
        <Box as="summary" cursor="pointer" fontWeight="600">{i18n.t('adminSupport.consistency')} · {detailsLoading ? "…" : clients.length}</Box>
        <Text fontSize="sm" my={2}>{i18n.t('adminSupport.chooseClient')}</Text>
        <Wrap>{clients.map(client => <WrapItem key={client.id}><Button size="sm" variant="outline" onClick={() => navigate(`/admin/client/${encodeURIComponent(client.id)}#admin-consistency`)}>{`${client.prenom || client.firstName || ''} ${client.nom || client.lastName || ''}`.trim() || client.email || client.id}</Button></WrapItem>)}</Wrap>
      </Box>}
            </VStack>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
              <Card as="details" bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
                <CardHeader as="summary" cursor="pointer" listStyleType="none" position="relative" pe={12} _after={{ content: '"⌄"', position: "absolute", insetEnd: 5, top: 5 }}>
                  <Heading size="md">{i18n.t("auto.AdminCoach.infos_compte", "Infos compte")}</Heading>
                  <Text color={muted} fontSize="sm">{i18n.t("auto.AdminCoach.users", "users/")}{id}
                  </Text>
                </CardHeader>
                <CardBody>
                  {!userData ? (
                    <Text color={muted}>{i18n.t("auto.AdminCoach.aucun_compte_trouve_users", "Aucun compte trouvé (users).")}</Text>
                  ) : (
                    <Table size="sm">
                      <Tbody>
                        <Tr><Th>{i18n.t("clientCreation.email", "Email")}</Th><Td>{userData.email || "—"}</Td></Tr>
                        <Tr><Th>{i18n.t("auth.register.role", "Rôle")}</Th><Td>{userData.role || "—"}</Td></Tr>
                        <Tr><Th>{i18n.t("auto.AdminCoach.abonnement_payant_actif", "Abonnement payant actif")}</Th><Td>{getAccessMeta(userData).paidActive ? "Oui" : "Non"}</Td></Tr>
                        <Tr><Th>{i18n.t("auto.AdminCoach.statut_d_acces", "Statut d’accès")}</Th><Td>{getAccessMeta(userData).label}</Td></Tr>
                        <Tr><Th>{i18n.t("auto.AdminCoach.essai_se_termine", "Essai se termine")}</Th><Td>{toLocale(userData.trialEndsAt)}</Td></Tr>
                        <Tr><Th>{i18n.t("auto.AdminCoach.prochaine_facture", "Prochaine facture")}</Th><Td>{toLocale(userData.nextInvoiceAt)}</Td></Tr>
                        <Tr><Th>{i18n.t("clientView.createdOn", "Créé le")}</Th><Td>{toLocale(userData.createdAt)}</Td></Tr>
                        <Tr>
                          <Th>{i18n.t("auto.ClubDashboard.derniere_visite", "Dernière visite")}</Th>
                          <Td>
                            <Text fontWeight="600">{toLocale(lastActivityValue)}</Text>
                            {lastActivityLocation !== "—" && (
                              <Text fontSize="sm" color={muted}>{lastActivityLocation}</Text>
                            )}
                          </Td>
                        </Tr>
                      </Tbody>
                    </Table>
                  )}
                </CardBody>
              </Card>

              <Card as="details" bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
                <CardHeader as="summary" cursor="pointer" listStyleType="none" position="relative" pe={12} _after={{ content: '"⌄"', position: "absolute", insetEnd: 5, top: 5 }}>
                  <Heading size="md">{i18n.t("auto.AdminCoach.infos_coach", "Infos coach")}</Heading>
                  <Text color={muted} fontSize="sm">{i18n.t("auto.AdminCoach.coachs", "coachs/")}{id}
                  </Text>
                </CardHeader>
                <CardBody>
                  {!coachData ? (
                    <Text color={muted}>{i18n.t("auto.AdminCoach.aucune_fiche_coach_trouvee_coachs", "Aucune fiche coach trouvée (coachs).")}</Text>
                  ) : (
                    <Table size="sm">
                      <Tbody>
                        <Tr><Th>{i18n.t("contact.fields.name.label", "Nom")}</Th><Td>{pickName(coachData, "—")}</Td></Tr>
                        <Tr><Th>{i18n.t("clientCreation.email", "Email")}</Th><Td>{coachData.email || "—"}</Td></Tr>
                        <Tr><Th>{i18n.t("clientView.createdOn", "Créé le")}</Th><Td>{toLocale(coachData.createdAt)}</Td></Tr>
                        <Tr><Th>{i18n.t("auto.AdminCoach.zone", "Zone")}</Th><Td>{coachData.zone || coachData.city || "—"}</Td></Tr>
                      </Tbody>
                    </Table>
                  )}
                </CardBody>
              </Card>
            </SimpleGrid>
          </TabPanel>

          {/* Clients */}
          <TabPanel px={0}>
            <Card bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
              <CardHeader>
                <HStack justify="space-between" align="center" flexWrap="wrap" gap={2}>
                  <Box>
                    <Heading size="md">{i18n.t("auto.AdminCoach.clients_crees", "Clients créés")}</Heading>
                    <Text color={muted} fontSize="sm">{i18n.t("auto.AdminCoach.recherche_clients_createdby", "Recherche: clients.createdBy ==")}{id}
                    </Text>
                  </Box>
                  <Tag colorScheme="blue">{detailsLoading ? "…" : clients.length}{i18n.t("auto.AdminCoach.trouve_s", "trouvé(s)")}</Tag>
                </HStack>
              </CardHeader>
              <CardBody>
                {detailsLoading ? <AppLoading label="Chargement des clients…" /> : clients.length === 0 ? (
                  <Text color={muted}>{i18n.t("auto.AdminCoach.aucun_client", "Aucun client.")}</Text>
                ) : (
                  <Box overflowX="auto" borderRadius="lg" border="1px solid" borderColor={borderCol}>
                    <Table size="sm">
                      <Tbody>
                        {clients.map((c) => (
                          <Tr key={c.id} _hover={{ bg: softBg }}>
                            <Td maxW={{ base: "240px", md: "520px" }}>
                              <Text fontWeight="600" noOfLines={1}>{pickName(c, c.id)}</Text>
                              <Text fontSize="sm" color={muted} noOfLines={1}>
                                {c.email || "—"}{i18n.t("auto.AdminCoach.cree", "• Créé:")}{toLocale(c.createdAt)}
                              </Text>
                              <Text fontSize="xs" color={muted} noOfLines={1}>{i18n.t("auto.AdminCoach.id", "ID:")}{c.id}
                              </Text>
                            </Td>
                            <Td>
                              <HStack justify="flex-end" flexWrap="wrap" gap={2}>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  leftIcon={<Icon as={MdPeople} />}
                                  onClick={() => navigate(`/admin/client/${c.id}`)}
                                >{i18n.t("nav.admin_view", "Admin")}</Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  rightIcon={<Icon as={MdOpenInNew} />}
                                  onClick={() => navigate(`/clients/${c.id}?adminCoachId=${id}`)}
                                >{i18n.t("auto.AdminCoach.vue_coach", "Vue coach")}</Button>
                              </HStack>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                )}
              </CardBody>
            </Card>

          </TabPanel>

          {/* Programmes */}
          <TabPanel px={0}>
            <Card bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
              <CardHeader>
                <HStack justify="space-between" align="center" flexWrap="wrap" gap={2}>
                  <Box>
                    <Heading size="md">{i18n.t("auto.ClubDashboard.programmes_crees", "Programmes créés")}</Heading>
                  </Box>
                  <Tag colorScheme="purple">{detailsLoading ? "…" : programs.length}{i18n.t("auto.AdminCoach.trouve_s", "trouvé(s)")}</Tag>
                </HStack>
              </CardHeader>
              <CardBody>
                {detailsLoading ? <AppLoading label="Chargement des programmes…" /> : programs.length === 0 ? (
                  <Text color={muted}>{i18n.t("auto.AdminCoach.aucun_programme", "Aucun programme.")}</Text>
                ) : (
                  <Box overflowX="auto" borderRadius="lg" border="1px solid" borderColor={borderCol}>
                    <Table size="sm">
                      <Tbody>
                        {programs.map((p) => {
                          const pname = pickProgramName(p, p.id);
                          const originLabel = p.origine || p.origin || p.source || "—";
                          const openPath = getProgramOpenPath(p);

                          return (
                            <Tr key={p.id} _hover={{ bg: softBg }}>
                              <Td maxW={{ base: "240px", md: "520px" }}>
                                <Text fontWeight="600" noOfLines={1}>{String(pname)}</Text>
                                <Text fontSize="sm" color={muted} noOfLines={2}>{i18n.t("auto.AdminCoach.cree_2", "Créé:")}{toLocale(p.createdAt)}{i18n.t("auto.AdminCoach.origine", "• Origine:")}{originLabel}
                                </Text>
                                <Text fontSize="xs" color={muted} noOfLines={1}>{i18n.t("auto.AdminCoach.id", "ID:")}{p.id}</Text>
                              </Td>
                              <Td>
                                <HStack justify="flex-end" flexWrap="wrap" gap={2}>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    leftIcon={<Icon as={MdFitnessCenter} />}
                                    onClick={() => navigate(`${openPath}?adminCoachId=${id}`)}
                                  >{i18n.t("programs.open", "Ouvrir")}</Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    rightIcon={<Icon as={MdOpenInNew} />}
                                    onClick={() => navigate(`/exercise-bank/program-builder/${p.id}?adminCoachId=${id}`)}
                                  >{i18n.t("programView.edit", "Modifier")}</Button>
                                </HStack>
                              </Td>
                            </Tr>
                          );
                        })}
                      </Tbody>
                    </Table>
                  </Box>
                )}
              </CardBody>
            </Card>

          </TabPanel>

          {/* Actions */}
          <TabPanel px={0}>
            <Card bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
              <CardHeader>
                <HStack justify="space-between" align="center" flexWrap="wrap" gap={3}>
                  <Box>
                    <Heading size="md">{i18n.t("auto.AdminCoach.pilotage_du_coach", "Pilotage du coach")}</Heading>
                    <Text color={muted} fontSize="sm">{i18n.t("auto.AdminCoach.essai_acces_mot_de_passe_et_actions_sensibles_sans", "Essai, accès, mot de passe et actions sensibles sans passer par Firestore.")}</Text>
                  </Box>
                  <Icon as={MdManageAccounts} boxSize={6} color={muted} />
                </HStack>
              </CardHeader>
              <CardBody>
                <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={5} alignItems="start">
                  <FormControl>
                    <FormLabel>{i18n.t("auto.AdminCoach.fin_d_acces_essai", "Fin d'accès / essai")}</FormLabel>
                    <VStack align="stretch" spacing={2}>
                      <Input
                        type="datetime-local"
                        value={trialEndInput}
                        onChange={(e) => setTrialEndInput(e.target.value)}
                      />
                      <Button leftIcon={<Icon as={MdEdit} />} onClick={editTrial} isLoading={busy.editTrial} width="100%">{i18n.t("auto.AdminCoach.appliquer", "Appliquer")}</Button>
                    </VStack>
                  </FormControl>

                  <FormControl>
                    <FormLabel>{i18n.t("auto.AdminCoach.statut_d_acces_2", "Statut d'accès")}</FormLabel>
                    <VStack align="stretch" spacing={2}>
                      <Select value={accessStatus} onChange={(e) => setAccessStatus(e.target.value)}>
                        <option value="free">{i18n.t("auto.AdminCoach.free", "Free")}</option>
                        <option value="trialing">{i18n.t("auto.AdminCoach.periode_d_essai", "Période d’essai")}</option>
                        <option value="active">{i18n.t("auto.AdminCoach.abonnement_payant_actif", "Abonnement payant actif")}</option>
                        <option value="past_due">{i18n.t("auto.AdminCoach.retard_paiement", "Retard paiement")}</option>
                        <option value="canceled">{i18n.t("clientsList.sub.canceled", "Annulé")}</option>
                      </Select>
                      <Button leftIcon={<Icon as={MdManageAccounts} />} onClick={updateAccessStatus} isLoading={busy.setAccess} width="100%">{i18n.t("auto.AdminCoach.mettre_a_jour", "Mettre à jour")}</Button>
                    </VStack>
                  </FormControl>

                  <VStack align="stretch" spacing={2}>
                    <Button leftIcon={<Icon as={MdLockReset} />} variant="outline" onClick={sendResetPassword} isLoading={busy.resetPassword}>{i18n.t("auto.AdminCoach.envoyer_lien_mot_de_passe_oublie", "Envoyer lien mot de passe oublié")}</Button>
                    <Button leftIcon={<Icon as={MdBlock} />} colorScheme="orange" variant="outline" onClick={cancelAccess} isLoading={busy.cancelAccess}>{i18n.t("auto.AdminCoach.annuler_abonnement_couper_acces", "Annuler abonnement / couper accès")}</Button>
                      <Modal isOpen={!!deletionPlan} onClose={() => {
                        if (busy.deleteCoach) return;
                        setDeletionPlan(null);
                        if (deletionReport?.status === "completed") navigate("/admin");
                      }} closeOnOverlayClick={false} closeOnEsc={!busy.deleteCoach} size="xl">
                        <ModalOverlay />
                        <ModalContent>
                          <ModalHeader>{deletionReport ? "Résultat de la suppression" : "Confirmer la suppression définitive"}</ModalHeader>
                          <ModalBody>
                            <VStack align="stretch" spacing={3}>
                              <Text fontWeight="600">{deletionPlan?.email} — {deletionPlan?.uid}</Text>
                              {deletionReport ? <>
                                <Alert status={deletionReport.status === "completed" ? "success" : "error"}><AlertIcon />
                                  {deletionReport.status === "completed" ? "Suppression terminée pour les éléments ci-dessous." : "Suppression incomplète. Consultez le détail avant de réessayer."}
                                </Alert>
                                <Text>Compte de connexion : {({ deleted: "supprimé", "already-absent": "déjà absent", pending: "non supprimé" })[deletionReport.auth]}</Text>
                                {deletionReport.documents.map(item => <Text key={item.path}>
                                  {item.path} : {({ deleted: "supprimé", pending: "non traité", incomplete: "partiellement supprimé", unverified: "état non vérifié", "in-progress": "état à vérifier" })[item.status]}
                                  {item.remaining !== undefined ? ` — ${item.remaining} document(s) restant(s)` : ""}
                                </Text>)}
                                {deletionReport.error && <Text>Erreur : {deletionReport.error}</Text>}
                                <Text fontSize="sm">Référence du bilan : {deletionReport.id}</Text>
                              </> : <>
                                <Text>Cette action est irréversible. Elle supprimera le compte de connexion et les documents suivants, avec toutes leurs sous-collections :</Text>
                                <Text>Compte de connexion : {deletionPlan?.authExists ? "sera supprimé" : "déjà absent"}</Text>
                                {deletionPlan?.documents.map(item => <Text key={item.path}>{item.path} — {item.count} document(s), sous-collections comprises</Text>)}
                                <Text>Les autres comptes, les données hors de ces fiches, les fichiers et Stripe ne seront pas supprimés. Cette action ne résilie pas les abonnements.</Text>
                                {!!deletionPlan?.excluded.length && <Alert status="warning"><AlertIcon />Fiches exclues car liées à un autre compte : {deletionPlan.excluded.join(", ")}</Alert>}
                                <FormControl>
                                  <FormLabel>Saisissez SUPPRIMER pour confirmer</FormLabel>
                                  <Input value={deletionConfirmation} onChange={event => setDeletionConfirmation(event.target.value)} isDisabled={busy.deleteCoach} />
                                </FormControl>
                              </>}
                              {deletionError && <Alert status="error"><AlertIcon />{deletionError}</Alert>}
                            </VStack>
                          </ModalBody>
                          <ModalFooter gap={3}>
                            <Button isDisabled={busy.deleteCoach} onClick={() => {
                              setDeletionPlan(null);
                              if (deletionReport?.status === "completed") navigate("/admin");
                            }}>{deletionReport ? "Fermer" : "Annuler"}</Button>
                            {!deletionReport && <Button colorScheme="red" isDisabled={deletionConfirmation !== "SUPPRIMER" || !!deletionError}
                              isLoading={busy.deleteCoach} onClick={confirmAccountDeletion}>Supprimer définitivement</Button>}
                          </ModalFooter>
                        </ModalContent>
                      </Modal>
                    <Button leftIcon={<Icon as={MdDelete} />} colorScheme="red" variant="outline" onClick={deleteCoach} isLoading={busy.deleteCoach}>{i18n.t("auto.AdminCoach.supprimer_le_compte_coach", "Supprimer le compte coach")}</Button>
                  </VStack>
                </SimpleGrid>
              </CardBody>
            </Card>


          </TabPanel>

          {/* Stripe */}
          <TabPanel px={0}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
              <Card bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
                <CardHeader>
                  <Heading size="md">{i18n.t("auto.AdminCoach.stripe_admin", "Stripe — Admin")}</Heading>
                  <Text color={muted} fontSize="sm">{i18n.t("auto.AdminCoach.donnees_stripe_consolidees_factures_retards_et_abo", "Données Stripe consolidées, factures, retards et abonnement.")}</Text>
                </CardHeader>
                <CardBody>
                  <HStack flexWrap="wrap" gap={2} mb={4}>
                    <Button
                      leftIcon={<Icon as={MdPayment} />}
                      onClick={openStripePortal}
                      isLoading={busy.portal}
                      variant="outline"
                    >{i18n.t("auto.AdminCoach.portail_stripe", "Portail Stripe")}</Button>
                    <Button
                      leftIcon={<Icon as={MdRefresh} />}
                      onClick={refreshStripe}
                      isLoading={stripeLoading}
                      variant="outline"
                    >{i18n.t("auto.AdminCoach.rafraichir", "Rafraîchir")}</Button>
                    <Button
                      leftIcon={<Icon as={MdReceipt} />}
                      onClick={reconcileStripe}
                      isLoading={busy.reconcile}
                      variant="outline"
                    >{i18n.t("auto.AdminCoach.reconcile", "Reconcile")}</Button>
                  </HStack>

                  <VStack align="stretch" spacing={1} color={muted} fontSize="sm">
                    <Text><Text as="span" fontWeight="600">{i18n.t("auto.AdminCoach.portail_stripe", "Portail Stripe")}</Text>{i18n.t("auto.AdminCoach.ouvre_le_portail_stripe_du_customer_pour_consulter", "ouvre le portail Stripe du customer pour consulter/gérer côté Stripe.")}</Text>
                    <Text><Text as="span" fontWeight="600">{i18n.t("auto.AdminCoach.rafraichir", "Rafraîchir")}</Text>{i18n.t("auto.AdminCoach.relit_stripe_sans_modifier_les_donnees", "relit Stripe sans modifier les données.")}</Text>
                    <Text><Text as="span" fontWeight="600">{i18n.t("auto.AdminCoach.reconcile", "Reconcile")}</Text>{i18n.t("auto.AdminCoach.resynchronise_firestore_avec_stripe_pour_remettre_", "resynchronise Firestore avec Stripe pour remettre le statut, l’abonnement et les dates à jour.")}</Text>
                  </VStack>

                  {stripeInfo?.fallbackReason || stripeInfo?.stripeAvailable === false ? (
                    <Alert status="warning" borderRadius="lg" mt={4}>
                      <AlertIcon />
                      <Box>
                        <Text fontWeight="600">{i18n.t("auto.AdminCoach.stripe_n_a_pas_repondu_pour_ce_profil", "Stripe n’a pas répondu pour ce profil.")}</Text>
                        <Text fontSize="sm">{i18n.t("auto.AdminCoach.les_valeurs_affichees_viennent_de_firestore_les_fa", "Les valeurs affichées viennent de Firestore. Les factures, paiements et retards réels apparaîtront quand le backend Stripe sera joignable.")}</Text>
                      </Box>
                    </Alert>
                  ) : null}

                  {stripeInfo ? (
                    <VStack align="stretch" spacing={4} mt={4}>
                      <Table size="sm">
                        <Tbody>
                          <Tr><Th>{i18n.t("auto.AdminCoach.customer", "Customer")}</Th><Td>{stripeInfo.customer?.id || stripeInfo.firestore?.stripeCustomerId || "—"}</Td></Tr>
                          <Tr><Th>{i18n.t("clientsList.table.subscription", "Abonnement")}</Th><Td>{stripeInfo.subscription?.status || stripeInfo.firestore?.subscriptionStatus || "—"}</Td></Tr>
                          <Tr>
                            <Th>{i18n.t("auto.AdminCoach.offre_facturee", "Offre facturée")}</Th>
                            <Td>
                              {stripeInfo.subscription?.price
                                ? [
                                    stripeInfo.subscription.price.productName || stripeInfo.subscription.price.nickname,
                                    stripeInfo.subscription.price.metadata?.packageTier,
                                  ].filter(Boolean).join(" · ") || "—"
                                : "—"}
                            </Td>
                          </Tr>
                          <Tr>
                            <Th>{i18n.t("auto.AdminCoach.tarif_recurrent", "Tarif récurrent")}</Th>
                            <Td>
                              {stripeInfo.subscription?.price
                                ? `${stripeInfo.subscription.price.amountLabel}${
                                    stripeInfo.subscription.price.recurring?.interval === "year"
                                      ? i18n.t("auto.AdminCoach.par_an", " / an")
                                      : i18n.t("auto.AdminCoach.par_mois", " / mois")
                                  }`
                                : "—"}
                            </Td>
                          </Tr>
                          <Tr><Th>{i18n.t("auto.AdminCoach.depuis_le", "Depuis le")}</Th><Td>{toLocale(stripeInfo.subscription?.startedAt || stripeInfo.firestore?.trialStartedAt)}</Td></Tr>
                          <Tr><Th>{i18n.t("auto.AdminCoach.periode_en_cours", "Période en cours")}</Th><Td>{toLocale(stripeInfo.subscription?.currentPeriodStart)} → {toLocale(stripeInfo.subscription?.currentPeriodEnd || stripeInfo.firestore?.nextInvoiceAt)}</Td></Tr>
                          <Tr><Th>{i18n.t("auto.AdminCoach.retard_paiement", "Retard paiement")}</Th><Td>{stripeInfo.hasPaymentDelay ? "Oui" : "Non"}</Td></Tr>
                          <Tr><Th>{i18n.t("auto.AdminCoach.montant_du", "Montant dû")}</Th><Td>{stripeInfo.amountDueLabel || "—"}</Td></Tr>
                        </Tbody>
                      </Table>

                      <Box overflowX="auto" borderRadius="lg" border="1px solid" borderColor={borderCol}>
                        <Table size="sm">
                          <Tbody>
                            {(stripeInfo.invoices || []).map((invoice) => {
                              const status = String(invoice.status || "").toLowerCase();
                              const isBusy = (action) => invoiceActionBusy === `${invoice.id}:${action}`;
                              const canSend = ["draft", "open"].includes(status) && invoice.collectionMethod === "send_invoice";
                              const canMarkPaid = ["open", "uncollectible"].includes(status);
                              const canMarkUncollectible = status === "open";
                              const canVoid = ["draft", "open", "uncollectible"].includes(status);

                              return (
                                <Tr key={invoice.id}>
                                  <Td minW="240px">
                                    <Text fontWeight="600">{invoice.number || invoice.id}</Text>
                                    <Text fontSize="xs" color={muted}>{i18n.t("auto.AdminCoach.creee", "Créée:")}{toLocale(invoice.created)}{i18n.t("auto.AdminCoach.echeance", "• Échéance:")}{toLocale(invoice.dueDate)}
                                    </Text>
                                  </Td>
                                  <Td minW="110px">{invoiceStatusLabel(invoice.status)}</Td>
                                  <Td minW="90px">{invoice.paid ? "Payée" : invoice.amountRemaining > 0 ? "À payer" : "—"}</Td>
                                  <Td minW="130px">{moneyMinor(invoice.amountPaid, invoice.currency)} / {moneyMinor(invoice.amountDue, invoice.currency)}</Td>
                                  <Td minW="150px">{invoice.finalizedAt ? "Finalisée" : invoice.attempted ? "Tentative" : "Brouillon"}</Td>
                                  <Td minW="330px">
                                    <Wrap spacing={2}>
                                      {(invoice.hostedInvoiceUrl || invoice.invoicePdf) && (
                                        <WrapItem>
                                          <Button
                                            size="xs"
                                            variant="outline"
                                            rightIcon={<Icon as={MdOpenInNew} />}
                                            onClick={() => openInvoiceUrl(invoice)}
                                          >{i18n.t("programs.open", "Ouvrir")}</Button>
                                        </WrapItem>
                                      )}
                                      {status === "draft" && (
                                        <WrapItem>
                                          <Button
                                            size="xs"
                                            variant="outline"
                                            leftIcon={<Icon as={MdCheckCircle} />}
                                            isLoading={isBusy("finalize")}
                                            onClick={() => runInvoiceAction(invoice, "finalize")}
                                          >{i18n.t("auto.AdminCoach.finaliser", "Finaliser")}</Button>
                                        </WrapItem>
                                      )}
                                      {canSend && (
                                        <WrapItem>
                                          <Button
                                            size="xs"
                                            variant="outline"
                                            leftIcon={<Icon as={MdSend} />}
                                            isLoading={isBusy("send")}
                                            onClick={() => runInvoiceAction(invoice, "send")}
                                          >{i18n.t("auto.AdminCoach.renvoyer", "Renvoyer")}</Button>
                                        </WrapItem>
                                      )}
                                      {canMarkPaid && (
                                        <WrapItem>
                                          <Button
                                            size="xs"
                                            variant="outline"
                                            colorScheme="green"
                                            leftIcon={<Icon as={MdCheckCircle} />}
                                            isLoading={isBusy("mark_paid")}
                                            onClick={() => runInvoiceAction(invoice, "mark_paid")}
                                          >{i18n.t("auto.AdminCoach.payee", "Payée")}</Button>
                                        </WrapItem>
                                      )}
                                      {canMarkUncollectible && (
                                        <WrapItem>
                                          <Button
                                            size="xs"
                                            variant="outline"
                                            colorScheme="orange"
                                            leftIcon={<Icon as={MdReport} />}
                                            isLoading={isBusy("mark_uncollectible")}
                                            onClick={() => runInvoiceAction(invoice, "mark_uncollectible")}
                                          >{i18n.t("auto.AdminCoach.impayee", "Impayée")}</Button>
                                        </WrapItem>
                                      )}
                                      {canVoid && (
                                        <WrapItem>
                                          <Button
                                            size="xs"
                                            variant="outline"
                                            colorScheme="red"
                                            leftIcon={<Icon as={MdCancel} />}
                                            isLoading={isBusy("void")}
                                            onClick={() => runInvoiceAction(invoice, "void")}
                                          >{i18n.t("exerciseCard.cancel", "Annuler")}</Button>
                                        </WrapItem>
                                      )}
                                    </Wrap>
                                  </Td>
                                </Tr>
                              );
                            })}
                            {(!stripeInfo.invoices || stripeInfo.invoices.length === 0) && (
                              <Tr><Td color={muted}>{i18n.t("auto.AdminCoach.aucune_facture_stripe_trouvee", "Aucune facture Stripe trouvée.")}</Td></Tr>
                            )}
                          </Tbody>
                        </Table>
                      </Box>
                    </VStack>
                  ) : null}
                </CardBody>
              </Card>

              <Card bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
                <CardHeader>
                  <Heading size="md">{i18n.t("auto.AdminCoach.creer_une_facture", "Créer une facture")}</Heading>
                  <Text color={muted} fontSize="sm">{i18n.t("auto.AdminCoach.cree_un_invoice_item_puis_une_invoice_stripe", "Crée un invoice item puis une invoice Stripe.")}</Text>
                </CardHeader>
                <CardBody>
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <FormControl gridColumn={{ base: "auto", md: "1 / -1" }}>
                      <FormLabel>{i18n.t("auto.AdminCoach.prix_stripe", "Prix Stripe")}</FormLabel>
                      <Select
                        value={invoicePriceId}
                        onChange={(e) => handleInvoicePriceChange(e.target.value)}
                        isDisabled={pricesLoading}
                      >
                        <option value="">
                          {pricesLoading
                            ? i18n.t("auto.AdminCoach.chargement_des_prix", "Chargement des prix…")
                            : i18n.t("auto.AdminCoach.montant_manuel", "Montant manuel")}
                        </option>
                        {stripePrices.map((price) => (
                          <option key={price.id} value={price.id}>
                            {price.label}
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                    <FormControl>
                      <FormLabel>{i18n.t("auto.AdminCoach.montant", "Montant")}</FormLabel>
                      <Input value={invoiceAmount} onChange={(e) => setInvoiceAmount(e.target.value)} placeholder="29.00" isDisabled={!!invoicePriceId} />
                    </FormControl>
                    <FormControl>
                      <FormLabel>{i18n.t("auto.AdminCoach.devise", "Devise")}</FormLabel>
                      <Select value={invoiceCurrency} onChange={(e) => setInvoiceCurrency(e.target.value)} isDisabled={!!invoicePriceId}>
                        <option value="eur">EUR</option>
                        <option value="usd">USD</option>
                        <option value="gbp">GBP</option>
                      </Select>
                    </FormControl>
                    <FormControl gridColumn={{ base: "auto", md: "1 / -1" }}>
                      <FormLabel>{i18n.t("auto.AdminCoach.description", "Description")}</FormLabel>
                      <Input value={invoiceDesc} onChange={(e) => setInvoiceDesc(e.target.value)} placeholder={i18n.t("auto.AdminCoach.facture_manuelle_admin", "Facture manuelle (admin)")} />
                    </FormControl>
                    <FormControl gridColumn={{ base: "auto", md: "1 / -1" }}>
                      <FormLabel>{i18n.t("auto.AdminCoach.envoyer_par_email", "Envoyer par email")}</FormLabel>
                      <Select value={sendEmail} onChange={(e) => setSendEmail(e.target.value)}>
                        <option value="yes">{i18n.t("common.yes", "Oui")}</option>
                        <option value="no">{i18n.t("common.no", "Non")}</option>
                      </Select>
                    </FormControl>
                  </SimpleGrid>

                  <Button
                    mt={4}
                    width="100%"
                    colorScheme="blue"
                    leftIcon={<Icon as={MdReceipt} />}
                    onClick={createInvoice}
                    isLoading={busy.createInvoice}
                  >{i18n.t("auto.AdminCoach.creer_la_facture", "Créer la facture")}</Button>
                </CardBody>
              </Card>
            </SimpleGrid>
          </TabPanel>

          {/* E-mails */}
          <TabPanel px={0}>
            <Suspense fallback={<AppLoading label="Chargement des e-mails..." />}>
              <AdminClientEmailPanel profileId={id} audience={emailAudience} onPasswordReset={sendResetPassword} passwordResetBusy={busy.resetPassword} />
            </Suspense>
          </TabPanel>

          {/* Données brutes */}
          <TabPanel px={0}>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
              <Card bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
                <CardHeader>
                  <Heading size="md">{i18n.t("auto.AdminCoach.users", "users/")}{id}</Heading>
                </CardHeader>
                <CardBody>
                  <Box
                    as="pre"
                    p={3}
                    bg={softBg}
                    borderRadius="lg"
                    border="1px solid"
                    borderColor={borderCol}
                    overflow="auto"
                    fontSize="xs"
                    whiteSpace="pre-wrap"
                  >
                    {JSON.stringify(userData || null, null, 2)}
                  </Box>
                </CardBody>
              </Card>

              <Card bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
                <CardHeader>
                  <Heading size="md">{i18n.t("auto.AdminCoach.coachs", "coachs/")}{id}</Heading>
                </CardHeader>
                <CardBody>
                  <Box
                    as="pre"
                    p={3}
                    bg={softBg}
                    borderRadius="lg"
                    border="1px solid"
                    borderColor={borderCol}
                    overflow="auto"
                    fontSize="xs"
                    whiteSpace="pre-wrap"
                  >
                    {JSON.stringify(coachData || null, null, 2)}
                  </Box>
                </CardBody>
              </Card>
            </SimpleGrid>
          </TabPanel>
          <TabPanel px={0}>
      <Card id="admin-capacity" scrollMarginTop="100px" mb={5} bg={cardBg} borderRadius="2xl" shadow="sm" border="1px solid" borderColor={borderCol}>
        <CardHeader>
          <Heading size="md">{i18n.t("adminLayout.capacity")}</Heading>
          <Text color={muted} fontSize="sm">
            {i18n.t("adminLayout.capacityHint")}
          </Text>
        </CardHeader>
        <CardBody>
          <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} spacing={4}>
            <FormControl>
              <FormLabel>{i18n.t("adminLayout.professionalAccess")}</FormLabel>
              <Select value={accessPackage} onChange={(e) => setAccessPackage(e.target.value)}>
                <option value="sport">Espace coach — Sport</option>
                <option value="nutrition">Espace coach — Nutrition</option>
                <option value="complete">Espace coach — Sport + Nutrition</option>
                <option value="club">Espace club — Sport + Nutrition</option>
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("adminLayout.clientLimit")}</FormLabel>
              <Input type="number" min="0" step="1" value={clientLimitInput} onChange={(e) => setClientLimitInput(e.target.value)} placeholder={i18n.t("adminLayout.unlimited")} />
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("adminLayout.proLimit")}</FormLabel>
              <Input type="number" min="0" step="1" value={proLimitInput} onChange={(e) => setProLimitInput(e.target.value)} placeholder={i18n.t("adminLayout.unlimited")} />
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("adminLayout.storageLimit")}</FormLabel>
              <Input type="number" min="1" step="1" value={storageLimitGbInput} onChange={(e) => setStorageLimitGbInput(e.target.value)} placeholder={i18n.t("adminLayout.unlimited")} />
            </FormControl>
          </SimpleGrid>
          <Text mt={3} fontSize="sm" color={muted}>
            {i18n.t("adminLayout.emptyUnlimited")}
          </Text>
          <Button mt={4} width="100%" leftIcon={<Icon as={MdManageAccounts} />} onClick={updateEntitlements} isLoading={busy.setEntitlements}>
            {i18n.t("adminLayout.saveCapacity")}
          </Button>
        </CardBody>
      </Card>
          </TabPanel>
        </TabPanels>
      </Tabs>
      </VStack>
    </Box>
  );
}
