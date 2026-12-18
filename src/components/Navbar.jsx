import { useCoachSpaces } from "../hooks/useCoachSpaces";
import { InvitationBadge } from "./CoachSpacesLink";
import DrawerContent from "./ui/DesktopDrawerContent";
import { newActionIcon } from "../styles/mobileDock";
import { resilientLazy } from "../utils/resilientLazy.jsx";
import PlanInclusionBadge from "./PlanInclusionBadge";
// src/components/Navbar.jsx
 
import React from "react";
import { apiFetch } from "../utils/api";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Flex,
  Box,
  Button,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  useColorMode,
  useDisclosure,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  VStack,
  Drawer,
  DrawerOverlay,
  DrawerCloseButton,
  DrawerHeader,
  DrawerBody,
  useBreakpointValue,
  Divider,
  HStack,
  Switch,
  FormControl,
  FormLabel,
  useColorModeValue,
  Text,
  Icon,
  Avatar,
  Badge,
  Portal,
} from "@chakra-ui/react";
import { AddIcon, HamburgerIcon, ChevronDownIcon } from "@chakra-ui/icons";
import {
  MdChevronRight,
  MdOutlineDarkMode,
  MdOutlineFitnessCenter,
  MdOutlineLibraryBooks,
  MdOutlinePeopleAlt,
  MdOutlinePerson,
  MdOutlinePowerSettingsNew,
  MdOutlineSettings,
  MdOutlineSpaceDashboard,
  MdOutlineHome,
  MdOutlineLightMode,
  MdOutlineInsights,
  MdOutlineRestaurant,
  MdOutlineNoteAdd,
  MdAutoAwesome,
  MdOutlineCalendarMonth,
  MdOutlineChat,
  MdOutlinePayments,
} from "react-icons/md";
import { useAuth } from "../AuthContext";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "./LanguageSwitcher";
import useAutoRevertColorMode from "../hooks/useAutoRevertColorMode";
import useMessagingContacts from "./messaging/useMessagingContacts";
import { canUseGuidedProgram, canUseNavbarBranding, hasPlanModule } from "../utils/proPlanAccess";

const loadClientCreation = () => import("./ClientCreation.jsx");
const ClientCreation = resilientLazy(loadClientCreation);

/* ========= ROUTES ========= */
const ROUTES = {
  home: "/",
  autoQuestionnaire: "/auto-program-questionnaire",
  clientQuestionnaire: "/questionnaire",
  coachBuilderNew: "/exercise-bank/program-builder/new",
  admin: "/admin",
  clubDashboard: "/club-dashboard",
  coachDashboard: "/coach-dashboard",
  coachProfile: "/coach/profile",
  coachOffers: "/coach/offers",
  coachSettings: "/settings-coach",
  coachPrograms: "/programmes",
  coachClients: "/clients",
  coachNutrition: "/nutrition-coach",
  coachStats: "/statistics-coach",
  exerciseBank: "/exercise-bank",
  clientDashboard: "/user-dashboard",
  clientProfile: "/profile",
  clientPrograms: "/mes-programmes",
  clientNutrition: "/nutrition",
  clientStats: "/statistiques",
  clientSettings: "/settings",
  messaging: "/messages",
  login: "/login",
  register: "/register",
};
/* ========================= */

const NAV_ROUTE_PRELOADS = {
  [ROUTES.home]: () => import("./HomePage.jsx"),
  [ROUTES.login]: () => import("../pages/Login.jsx"),
  [ROUTES.register]: () => import("../pages/Register.jsx"),
  [ROUTES.autoQuestionnaire]: () => import("./AutoProgramQuestionnaire.jsx"),
  [ROUTES.clientQuestionnaire]: () => import("./AutoProgramQuestionnaire.jsx"),
  [ROUTES.coachBuilderNew]: () => import("./ProgramBuilderPage.jsx"),
  [ROUTES.admin]: () => import("./AdminDashboard.jsx"),
  [ROUTES.clubDashboard]: () => import("../pages/ClubDashboard.jsx"),
  [ROUTES.coachDashboard]: () => import("./CoachDashboard.jsx"),
  [ROUTES.coachOffers]: () => import("../pages/CoachOffersPage.jsx"),
  [ROUTES.coachProfile]: () => import("../pages/ProfilePageCoach.jsx"),
  [ROUTES.coachSettings]: () => import("../pages/SettingsPageCoach.jsx"),
  [ROUTES.coachPrograms]: () => import("./ProgramsPage.jsx"),
  [ROUTES.coachClients]: () => import("./Clients.jsx"),
  [ROUTES.coachNutrition]: () => import("../pages/CoachNutritionPage.jsx"),
  [ROUTES.coachStats]: () => import("../pages/StatisticsPageCoach.jsx"),
  [ROUTES.exerciseBank]: () => import("./ExerciseBank.jsx"),
  [ROUTES.clientDashboard]: () => import("./Clientdashboard.jsx"),
  [ROUTES.clientProfile]: () => import("../pages/ProfilePageClient.jsx"),
  [ROUTES.clientPrograms]: () => import("../pages/MyPrograms.jsx"),
  [ROUTES.clientNutrition]: () => import("../pages/ClientNutritionPage.jsx"),
  [ROUTES.clientStats]: () => import("../pages/StatisticsPageClient.jsx"),
  [ROUTES.clientSettings]: () => import("../pages/SettingsPageClient.jsx"),
  [ROUTES.messaging]: () => import("../pages/MessagingPage.jsx"),
};

const NutritionQuickCreateModal = resilientLazy(() => import("./NutritionQuickCreateModal.jsx"));
const DEFAULT_BRAND_LABEL = "BoostYourLife.coach";

export default function Navbar() {
  const { t } = useTranslation();
  const nav = (k, fb) => t(k, fb);
  const { user, logout, isAdmin, effectiveRole, setViewAs } = useAuth();
  const { unreadCount: messagingUnreadCount } = useMessagingContacts();

  const displayFirstName =
    user?.firstName ||
    user?.prenom ||
    user?.displayName?.split?.(" ")?.[0] ||
    "";

  const displayLastName = user?.lastName || user?.nom || "";

  const displayFullName =
    `${displayFirstName} ${displayLastName}`.trim() ||
    user?.displayName ||
    "User";

  const { colorMode, setColorMode } = useColorMode();
  const { markManualChoice } = useAutoRevertColorMode();

  const choiceModal = useDisclosure();
  const nutritionModal = useDisclosure();
  const toast = useToast();
  const clientModal = useDisclosure();
  const mobileNav = useDisclosure();

  const navigate = useNavigate();
  const location = useLocation();

  const isAuthPage = [ROUTES.login, ROUTES.register].includes(location.pathname);
  const isDesktop = useBreakpointValue({ base: false, lg: true });
  const isHome = location.pathname === ROUTES.home;

  const roleEffective = effectiveRole;
  const showCoachUI = roleEffective === "coach";
  const isClient = user?.role === "particulier";
  const isClubOwner =
    user?.role === "coach" &&
    (user?.manualEntitlements === true
      ? user?.workspaceAccess?.club === true
      : user?.accountType === "club_owner" || user?.clubRole === "owner");
  const isClubContext =
    (user?.role === "coach" || user?.role === "admin") &&
    (isClubOwner || location.pathname.startsWith(ROUTES.clubDashboard));
  const accountMenuName = isClubOwner
    ? user?.clubName?.trim() || nav("nav.club_dashboard", "Dashboard club")
    : displayFullName;
  const accountMenuLabel = isClubOwner ? accountMenuName : displayFirstName || nav("greeting.coach", "Compte");
  const navbarBrandAllowed = canUseNavbarBranding(
    user?.proAccess || {
      packageKey: user?.packageKey,
      packageTier: user?.packageTier,
      branding: user?.branding,
    }
  );
  const guidedProgramAllowed = canUseGuidedProgram(
    user?.proAccess || {
      packageKey: user?.packageKey,
      packageTier: user?.packageTier,
      branding: user?.branding,
    }
  );
  const hasNutritionAccess = hasPlanModule(user, "nutrition");
  const hasSportAccess = hasPlanModule(user, "sport");
  const isNutritionOnlyCoach = showCoachUI && hasNutritionAccess && !hasSportAccess;
  const isMixedCoach = showCoachUI && hasNutritionAccess && hasSportAccess;
  const customNavbarName = user?.settings?.navbarBrandName?.trim?.();
  const inheritsBrand = isClient || (user?.accountType === "club_member" && user?.clubRole !== "owner");
  const [inheritedBrand, setInheritedBrand] = React.useState(null);
  React.useEffect(() => {
    setInheritedBrand(null);
    if (!inheritsBrand || !user?.uid) return undefined;
    let active = true;
    let controller;
    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      const signal = requestController.signal;
      const timer = setTimeout(() => requestController.abort(), 10000);
      try {
        const result = await apiFetch("/client-profile/navigation-brand", { signal });
        if (active && !signal.aborted) setInheritedBrand({ uid: user.uid, label: result.label });
      } catch {
        if (active && controller === requestController) setInheritedBrand(null);
      } finally { clearTimeout(timer); }
    };
    refresh();
    const interval = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      controller?.abort();
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [inheritsBrand, user?.uid, location.pathname]);
  const brandLabel = inheritsBrand
    ? (inheritedBrand?.uid === user?.uid && inheritedBrand.label) || DEFAULT_BRAND_LABEL
    : (isClubContext || user?.clubId) && user?.clubName?.trim()
      ? user.clubName.trim()
      : navbarBrandAllowed && customNavbarName
      ? customNavbarName
      : DEFAULT_BRAND_LABEL;
  const adminCoachId = new URLSearchParams(location.search).get("adminCoachId") || "";
  const clientCustomProgramLabel = nav("nav.create_my_program", "Créer mon programme");
  const withAdminCoach = (path) => {
    if (isClubContext || !isAdmin || !showCoachUI || !adminCoachId) return path;
    return `${path}${path.includes("?") ? "&" : "?"}adminCoachId=${encodeURIComponent(adminCoachId)}`;
  };
  const preloadPath = React.useCallback((path = "") => {
    const normalizedPath = String(path).split("?")[0].split("#")[0] || ROUTES.home;
    const exactLoader = NAV_ROUTE_PRELOADS[normalizedPath];
    const prefix = Object.keys(NAV_ROUTE_PRELOADS)
      .filter((route) => route !== ROUTES.home)
      .find((route) => normalizedPath.startsWith(`${route}/`));
    const loader = exactLoader || NAV_ROUTE_PRELOADS[prefix];
    loader?.().catch(() => {});
  }, []);
  const preloadInteractionProps = React.useCallback(
    (path) => ({
      onMouseEnter: () => preloadPath(path),
      onTouchStart: () => preloadPath(path),
      onPointerDown: () => preloadPath(path),
      onFocus: () => preloadPath(path),
    }),
    [preloadPath]
  );

  const handleLogout = () => {
    logout();
    setTimeout(() => navigate(ROUTES.home), 100);
  };

  const goToClientQuestionnaire = () => {
    choiceModal.onClose();
    mobileNav.onClose();
    navigate(ROUTES.clientQuestionnaire);
  };

  const [desktopMenuOpen, setDesktopMenuOpen] = React.useState(false);
  const spaces = useCoachSpaces(user, showCoachUI && !isClubContext && !isAuthPage, {
    live: true, menuOpen: desktopMenuOpen || mobileNav.isOpen,
  });
  const invitationCount = spaces?.count || 0;
  const menuLabel = nav("nav.open_menu", "Ouvrir le menu") +
    (invitationCount ? ", " + nav("coachSpaces.invitations", "Invitations") + " " + invitationCount : "");
  const coachLinks = [
    { label: nav("nav.dashboard", "Tableau de bord"), to: ROUTES.coachDashboard, icon: MdOutlineHome },
    { label: nav("messaging.title", "Messagerie"), to: ROUTES.messaging, icon: MdOutlineChat },
    { label: isNutritionOnlyCoach ? nav("nav.my_patients", "Mes patients") : nav("nav.my_clients", "Mes clients"), to: ROUTES.coachClients, icon: MdOutlinePeopleAlt },
    { label: nav("nav.my_patients", "Mes patients"), to: `${ROUTES.coachClients}?view=nutrition`, icon: MdOutlineRestaurant, mixedOnly: true },
    { label: nav("nav.nutrition", "Nutrition"), to: ROUTES.coachNutrition, icon: MdOutlineRestaurant },
    { label: nav("nav.all_programs", "Tous les programmes"), to: ROUTES.coachPrograms, icon: MdOutlineFitnessCenter },
    { label: nav("nav.exercise_bank", "Banque d'exercices"), to: ROUTES.exerciseBank, icon: MdOutlineLibraryBooks },
    { label: nav("nav.statistics", "Statistiques"), to: ROUTES.coachStats, icon: MdOutlineInsights },
    { label: nav("nav.offers_payments", "Offres et paiements"), to: ROUTES.coachOffers, icon: MdOutlinePayments },
    ...(spaces?.visible ? [{ label: nav("coachSpaces.title", "Mes espaces"), to: "/coach/spaces", icon: MdOutlineSpaceDashboard }] : []),
    { label: nav("nav.profile", "Profil"), to: ROUTES.coachProfile, icon: MdOutlinePerson },
  ];

  const clientLinks = [
    { label: nav("nav.dashboard", "Tableau de bord"), to: ROUTES.clientDashboard, icon: MdOutlineSpaceDashboard },
    { label: nav("messaging.title", "Messagerie"), to: ROUTES.messaging, icon: MdOutlineChat },
    { label: nav("nav.profile", "Profil"), to: ROUTES.clientProfile, icon: MdOutlinePerson },
    { label: nav("nav.my_programs", "Mes programmes"), to: ROUTES.clientPrograms, icon: MdOutlineFitnessCenter },
    { label: nav("nav.nutrition", "Nutrition"), to: ROUTES.clientNutrition, icon: MdOutlineRestaurant },
    { label: nav("nav.statistics", "Statistiques"), to: ROUTES.clientStats, icon: MdOutlineInsights },
  ];

  const messagingClubId = (isAdmin ? new URLSearchParams(location.search).get("adminClubId") || new URLSearchParams(location.search).get("clubId") : "") || user?.clubId || "";
  const clubMessagingTo = `${ROUTES.messaging}?mode=club${messagingClubId ? `&clubId=${encodeURIComponent(messagingClubId)}` : ""}`;
  const clubLinks = [
    { label: nav("nav.dashboard", "Tableau de bord"), to: ROUTES.clubDashboard, icon: MdOutlineSpaceDashboard },
    { label: nav("messaging.title", "Messagerie"), to: clubMessagingTo, icon: MdOutlineChat },
    { label: nav("clubDashboard.tools.management", "Gestion"), to: `${ROUTES.clubDashboard}/actions-groupees`, icon: MdOutlineNoteAdd },
    { label: nav("auto.ClubDashboard.equipe", "Équipe"), to: `${ROUTES.clubDashboard}/team`, icon: MdOutlinePeopleAlt },
    { label: nav("calendar.title", "Calendrier"), to: `${ROUTES.clubDashboard}/calendrier`, icon: MdOutlineCalendarMonth },
    { label: nav("clientsList.stats.clients", "Clients"), to: `${ROUTES.clubDashboard}/clients`, icon: MdOutlinePeopleAlt },
    { label: nav("nav.programs", "Programmes"), to: `${ROUTES.clubDashboard}/programmes`, icon: MdOutlineLibraryBooks },
    { label: nav("nav.nutrition", "Nutrition"), to: `${ROUTES.clubDashboard}/nutrition`, icon: MdOutlineRestaurant },
    { label: nav("nav.statistics", "Statistiques"), to: `${ROUTES.clubDashboard}/statistiques`, icon: MdOutlineInsights },
  ];

  const linksToShow = (isClubContext ? clubLinks : showCoachUI ? coachLinks : clientLinks).filter((link) => {
    if (link.mixedOnly) return isMixedCoach;
    if (link.to === ROUTES.coachNutrition) return hasNutritionAccess;
    if (link.to === `${ROUTES.clubDashboard}/nutrition`) return isAdmin || isClubOwner || hasNutritionAccess;
    if (link.to === ROUTES.coachPrograms || link.to === ROUTES.exerciseBank) return isClubContext || isAdmin || hasSportAccess;
    return true;
  });
  const settingsTo = isClubContext ? `${ROUTES.clubDashboard}/settings` : showCoachUI ? ROUTES.coachSettings : ROUTES.clientSettings;

  const headerBg = useColorModeValue("rgba(255,255,255,0.86)", "rgba(10,14,24,0.82)");
  const headerBorder = useColorModeValue("rgba(15,23,42,0.08)", "rgba(255,255,255,0.08)");
  const headerText = useColorModeValue("gray.900", "white");
  const actionBg = useColorModeValue("rgba(15,23,42,0.04)", "rgba(255,255,255,0.06)");
  const actionBorder = useColorModeValue("rgba(15,23,42,0.08)", "rgba(255,255,255,0.10)");
  const logoText = useColorModeValue("#171717", "white");
  const primaryActionBg = "action";
  const primaryActionHoverBg = "actionHover";
  const primaryActionActiveBg = "actionPressed";
  const adminLabelColor = useColorModeValue("orange.500", "yellow.200");
  const accountHoverBg = useColorModeValue("rgba(15,23,42,0.07)", "rgba(255,255,255,0.10)");
  const avatarBg = useColorModeValue("gray.100", "whiteAlpha.160");
  const avatarColor = useColorModeValue("gray.700", "white");
  const logoutBorderColor = useColorModeValue("rgba(239,68,68,0.14)", "rgba(252,165,165,0.20)");
  const logoutBg = useColorModeValue("rgba(239,68,68,0.04)", "rgba(239,68,68,0.08)");
  const logoutColor = useColorModeValue("red.500", "red.300");
  const logoutHoverBg = useColorModeValue("rgba(239,68,68,0.10)", "rgba(239,68,68,0.14)");
  const logoutIconBg = useColorModeValue("rgba(239,68,68,0.08)", "rgba(239,68,68,0.14)");
  const logoutIconBorder = useColorModeValue("rgba(239,68,68,0.18)", "rgba(252,165,165,0.22)");
  const logoutChevronColor = useColorModeValue("red.300", "red.200");

  const menuPanelBg = useColorModeValue("white", "#0F172A");
  const menuFg = useColorModeValue("gray.900", "white");
  const menuMuted = useColorModeValue("gray.500", "rgba(255,255,255,0.56)");
  const menuBd = useColorModeValue("blackAlpha.100", "whiteAlpha.120");
  const menuItemHover = useColorModeValue("rgba(15,23,42,0.06)", "rgba(255,255,255,0.10)");
  const menuItemActiveBg = useColorModeValue(
    "rgba(15,23,42,0.06)",
    "rgba(255,255,255,0.10)"
  );
  const menuItemBorder = useColorModeValue("rgba(15,23,42,0.06)", "rgba(255,255,255,0.06)");
  const menuItemActiveBorder = useColorModeValue("rgba(15,23,42,0.12)", "rgba(255,255,255,0.16)");
  const menuItemTextHover = useColorModeValue("gray.900", "white");
  const menuItemIconBg = useColorModeValue("rgba(15,23,42,0.06)", "rgba(255,255,255,0.08)");
  const menuItemIconBorder = useColorModeValue("rgba(15,23,42,0.08)", "rgba(255,255,255,0.12)");
  const menuPanelAccent = useColorModeValue(
    "radial-gradient(circle at top right, rgba(59,130,246,0.14), transparent 34%), radial-gradient(circle at bottom left, rgba(16,185,129,0.12), transparent 28%)",
    "radial-gradient(circle at top right, rgba(59,130,246,0.18), transparent 38%), radial-gradient(circle at bottom left, rgba(16,185,129,0.14), transparent 32%)"
  );

  const mobileDrawerBg = useColorModeValue("rgba(255,255,255,0.98)", "rgba(10,14,24,0.98)");
  const mobileSectionBg = useColorModeValue("rgba(255,255,255,0.72)", "rgba(15,23,42,0.78)");
  const mobileItemHover = useColorModeValue("rgba(15,23,42,0.06)", "rgba(255,255,255,0.10)");
  const mobileItemActiveBg = useColorModeValue("rgba(15,23,42,0.08)", "rgba(255,255,255,0.12)");
  const mobileItemTextHover = useColorModeValue("gray.900", "white");
  const mobileSectionBorder = useColorModeValue("rgba(15,23,42,0.08)", "rgba(148,163,184,0.22)");
  const mobileSectionShadow = useColorModeValue(
    "0 20px 50px rgba(15,23,42,0.08)",
    "0 20px 60px rgba(0,0,0,0.35)"
  );
  const mobileItemBg = useColorModeValue("rgba(255,255,255,0.02)", "rgba(255,255,255,0.02)");
  const mobileItemBorder = useColorModeValue("rgba(15,23,42,0.06)", "rgba(255,255,255,0.06)");
  const mobileItemActiveBorder = useColorModeValue("rgba(15,23,42,0.12)", "rgba(255,255,255,0.16)");
  const mobileItemActiveText = useColorModeValue("gray.900", "white");
  const mobileItemActiveGradient = useColorModeValue(
    "rgba(15,23,42,0.08)",
    "rgba(255,255,255,0.12)"
  );
  const mobileIconBg = useColorModeValue("rgba(15,23,42,0.06)", "rgba(255,255,255,0.08)");
  const mobileIconBorder = useColorModeValue("rgba(15,23,42,0.08)", "rgba(255,255,255,0.12)");
  const mobileDrawerAccent = useColorModeValue(
    "radial-gradient(circle at top right, rgba(59,130,246,0.18), transparent 38%), radial-gradient(circle at bottom left, rgba(16,185,129,0.16), transparent 32%)",
    "radial-gradient(circle at top right, rgba(59,130,246,0.22), transparent 42%), radial-gradient(circle at bottom left, rgba(16,185,129,0.18), transparent 36%)"
  );
  const modalActionBorder = useColorModeValue("rgba(15,23,42,0.10)", "rgba(255,255,255,0.14)");
  const modalActionBg = useColorModeValue("white", "rgba(255,255,255,0.03)");
  const modalActionHoverBg = useColorModeValue("rgba(15,23,42,0.04)", "rgba(255,255,255,0.06)");
  const modalActionHoverBorder = useColorModeValue("rgba(15,23,42,0.18)", "rgba(255,255,255,0.26)");
  const modalActionHoverShadow = useColorModeValue(
    "0 10px 24px rgba(15,23,42,0.08)",
    "0 12px 26px rgba(0,0,0,0.24)"
  );

  const shadow = useColorModeValue(
    "0 12px 30px rgba(15,23,42,0.08)",
    "0 12px 30px rgba(0,0,0,0.30)"
  );

  const adminSwitchChecked = isAdmin && roleEffective === "admin";

  const themeLabel =
    colorMode === "light"
      ? nav("nav.dark_mode", "Mode nuit")
      : nav("nav.light_mode", "Mode jour");

  const handleThemeToggle = () => {
    const next = colorMode === "light" ? "dark" : "light";
    setColorMode(next);
    markManualChoice(next);
  };

  const isCurrentRoute = (to) => {
    const [targetPath, targetSearch = ""] = to.split("?");
    if (targetPath === `${ROUTES.clubDashboard}/actions-groupees` &&
        ["actions-groupees", "offres", "alertes", "journal", "audit", "objectifs", "exports"].some(path => location.pathname === `${ROUTES.clubDashboard}/${path}`)) return true;
    if (location.pathname !== targetPath) return false;
    if (!targetSearch) {
      if (targetPath === ROUTES.coachClients && new URLSearchParams(location.search).get("view") === "nutrition") {
        return false;
      }
      return true;
    }
    const currentParams = new URLSearchParams(location.search);
    const targetParams = new URLSearchParams(targetSearch);
    return [...targetParams.entries()].every(([key, value]) => currentParams.get(key) === value);
  };

  const langFixSx = useColorModeValue(
    {
      "& .chakra-button": {
        bg: "blackAlpha.50",
        color: "gray.800",
        border: "1px solid",
        borderColor: "blackAlpha.200",
        borderRadius: "10px",
        fontWeight: "600",
      },
      "& .chakra-button:hover": {
        bg: "blackAlpha.100",
      },
      "& .chakra-button[aria-pressed='true'], & .chakra-button[aria-current='true'], & .chakra-button[data-active='true']":
        {
          bg: "#111827",
          color: "white",
          borderColor: "#111827",
        },
    },
    {
      "& .chakra-button": {
        bg: "whiteAlpha.100",
        color: "white",
        border: "1px solid",
        borderColor: "whiteAlpha.200",
        borderRadius: "10px",
        fontWeight: "600",
      },
      "& .chakra-button:hover": {
        bg: "whiteAlpha.160",
      },
      "& .chakra-button[aria-pressed='true'], & .chakra-button[aria-current='true'], & .chakra-button[data-active='true']":
        {
          bg: "rgba(255,255,255,0.16)",
          color: "white",
          borderColor: "rgba(255,255,255,0.16)",
        },
    }
  );

  React.useEffect(() => {
    if (!isClubOwner) return;
    const open = () => choiceModal.onOpen();
    window.addEventListener('club-open-new', open);
    return () => window.removeEventListener('club-open-new', open);
  }, [isClubOwner, choiceModal.onOpen]);

  React.useEffect(() => {
    if (!isClubOwner) return;
    const publish = detail => window.dispatchEvent(new CustomEvent("club-new-visibility", { detail }));
    publish(choiceModal.isOpen);
    if (choiceModal.isOpen) return () => publish(false);
  }, [isClubOwner, choiceModal.isOpen]);

  const renderQuickCoachActions = ({ compact = false, onAfterClick }) => (
    <HStack spacing={2} flexWrap="wrap">
      <Button
        data-tour="coach-new"
        aria-haspopup="dialog"
        aria-expanded={choiceModal.isOpen}
        leftIcon={<AddIcon sx={newActionIcon(choiceModal.isOpen)} />}
        size={compact ? "sm" : "md"}
        h={compact ? "40px" : "44px"}
        px={compact ? 4 : 5}
        borderRadius="16px"
        bg={primaryActionBg}
        color="white"
        fontWeight="600"
        letterSpacing="-0.01em"
        _hover={{ bg: primaryActionHoverBg }}
        _active={{ bg: primaryActionActiveBg }}
        onClick={() => {
          choiceModal.onOpen();
          onAfterClick?.();
        }}
      >
        {nav("nav.new", "Nouveau")}
      </Button>
    </HStack>
  );

  const isCoachDashboard = location.pathname === ROUTES.coachDashboard;
  const isClientDashboard = location.pathname === ROUTES.clientDashboard;
  const useDashboardMenuTrigger = isCoachDashboard || isClientDashboard;

  return (
    <>
      {user?.planPreview && <Box position="fixed" bottom="12px" left="12px" zIndex={1500} bg="gray.900" color="white" p={3} borderRadius="12px" fontSize="sm">Simulation locale : {user.planPreview} — abonnement inchangé</Box>}
      <Flex
        data-tour="main-navigation"
        as="nav"
        position={isCoachDashboard ? "fixed" : "sticky"}
        top={0}
        left={isCoachDashboard ? 0 : undefined}
        right={isCoachDashboard ? 0 : undefined}
        zIndex={30}
        px={{ base: 3, md: 5 }}
        py={3}
        bg={headerBg}
        backdropFilter="blur(14px)"
        borderBottom="1px solid"
        borderColor={headerBorder}
        color={headerText}
        align="center"
        justify="space-between"
        w="100%"
        boxShadow={shadow}
      >
        <HStack spacing={4} minW={0} flexShrink={1}>
          <Box
            as={Link}
            to={ROUTES.home}
            fontSize={{ base: "lg", md: "2xl" }}
            fontWeight="900"
            color={logoText}
            _hover={{ textDecoration: "none", opacity: 0.92 }}
            sx={{
              "&&[href]:hover, &&[href]:focus-visible": {
                textDecoration: "none",
              },
            }}
            letterSpacing="-0.02em"
            minW={0}
          >
            {brandLabel}
          </Box>
        </HStack>

        {isDesktop && !isAuthPage && user ? (
          <HStack spacing={3} flexShrink={0} ml="auto">
            {isAdmin && (
              <FormControl display="flex" alignItems="center" w="auto">
                <FormLabel
                  htmlFor="toggle-admin"
                  mb="0"
                  color={adminLabelColor}
                  fontWeight="600"
                >
                  {nav("nav.admin_view", "Admin")}
                </FormLabel>
                <Switch
                  id="toggle-admin"
                  isChecked={adminSwitchChecked}
                  onChange={() => {
                    const goAdmin = !adminSwitchChecked;
                    setViewAs(goAdmin ? "admin" : "coach");
                    navigate(goAdmin ? ROUTES.admin : withAdminCoach(ROUTES.coachDashboard));
                  }}
                  colorScheme="yellow"
                />
              </FormControl>
            )}

            <HStack spacing={3} flexShrink={0}>
                {showCoachUI && renderQuickCoachActions({ compact: true })}

                {isClient && (
                  <Button
                    data-tour="client-custom-program"
                    leftIcon={<AddIcon />}
                    size="sm"
                    h="40px"
                    px={4}
                    borderRadius="16px"
                    bg={primaryActionBg}
                    color="white"
                    fontWeight="600"
                    _hover={{ bg: primaryActionHoverBg }}
                    _active={{ bg: primaryActionActiveBg }}
                    {...preloadInteractionProps(ROUTES.clientQuestionnaire)}
                    onClick={goToClientQuestionnaire}
                  >
                    {clientCustomProgramLabel}
                  </Button>
                )}

                <Menu onOpen={() => setDesktopMenuOpen(true)} onClose={() => setDesktopMenuOpen(false)} placement="bottom-end" isLazy strategy="fixed" gutter={10}>
              <MenuButton
                as={Button}
                position="relative"
                overflow="visible"
                aria-label={invitationCount ? menuLabel : undefined}
                rightIcon={<ChevronDownIcon />}
                variant="outline"
                borderRadius="18px"
                bg={actionBg}
                borderColor={actionBorder}
                color={headerText}
                _hover={{
                  bg: accountHoverBg,
                }}
                px={3}
                h="44px"
              >
                <HStack spacing={2}>
                  {useDashboardMenuTrigger ? (
                    <Flex
                      w="32px"
                      h="32px"
                      align="center"
                      justify="center"
                      borderRadius="10px"
                      bg={avatarBg}
                      color={avatarColor}
                    >
                      <Icon as={MdOutlineSpaceDashboard} boxSize="19px" />
                    </Flex>
                  ) : (
                    <Avatar
                      size="sm"
                      name={accountMenuName}
                      bg={avatarBg}
                      color={avatarColor}
                    />
                  )}
                  <Text display={{ base: "none", xl: "block" }} maxW="120px" noOfLines={1} fontWeight="600">
                    {useDashboardMenuTrigger
                      ? nav("nav.menu", "Menu")
                      : accountMenuLabel}
                  </Text>
                </HStack>
                <InvitationBadge count={invitationCount} corner />
              </MenuButton>

              <Portal>
                <MenuList
                  zIndex={2000}
                  sx={{
                    '& a[role="menuitem"][href], & a[role="menuitem"][href]:hover, & a[role="menuitem"][href]:focus-visible': {
                      textDecoration: "none",
                    },
                  }}
                  bg={menuPanelBg}
                  backgroundImage={menuPanelAccent}
                  color={menuFg}
                  borderColor={menuBd}
                  p={3}
                  minW="300px"
                  w="320px"
                  maxW="calc(100vw - 24px)"
                  maxH="calc(100vh - 96px)"
                  overflowY="auto"
                  overflowX="hidden"
                  borderRadius="24px"
                  boxShadow="2xl"
                  backdropFilter="blur(16px)"
                >
                  <VStack align="stretch" spacing={2}>
                    <Box px={2} pt={1} pb={1}>
                      <Text
                        fontSize="xs"
                        textTransform="uppercase"
                        letterSpacing="0.08em"
                        color={menuMuted}
                        fontWeight="600"
                      >
                        {isClubContext ? nav("nav.club_space", "Espace Club") : "Navigation"}
                      </Text>
                    </Box>

                    {linksToShow.map((link) => (
                      <MenuItem
                        as={Link}
                        to={withAdminCoach(link.to)}
                        key={link.to}
                        {...preloadInteractionProps(link.to)}
                        bg={isCurrentRoute(link.to) ? menuItemActiveBg : "transparent"}
                        py={3}
                        px={3}
                        borderRadius="18px"
                        border="1px solid"
                        borderColor={isCurrentRoute(link.to) ? menuItemActiveBorder : menuItemBorder}
                        fontWeight="600"
                        fontSize="md"
                        whiteSpace="normal"
                        transition="all 0.2s ease"
                        _hover={{
                          bg: menuItemHover,
                          color: menuItemTextHover,
                          transform: "translateX(2px)",
                          boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                        }}
                        _focus={{
                          bg: menuItemHover,
                          color: menuItemTextHover,
                          boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                        }}
                      >
                        <HStack w="full" justify="space-between" spacing={3}>
                          <HStack spacing={3} minW={0}>
                            <Flex
                              w="38px"
                              h="38px"
                              borderRadius="14px"
                              align="center"
                              justify="center"
                              bg={menuItemIconBg}
                              border="1px solid"
                              borderColor={menuItemIconBorder}
                              color={isCurrentRoute(link.to) ? mobileItemActiveText : menuItemTextHover}
                              flexShrink={0}
                            >
                              <Icon as={link.icon} boxSize="18px" />
                            </Flex>
                            <Text fontWeight="600" noOfLines={2}>
                              {link.label}
                              {showCoachUI && [ROUTES.coachNutrition, ROUTES.coachPrograms, ROUTES.exerciseBank].includes(link.to) && <PlanInclusionBadge included={isAdmin || (link.to === ROUTES.coachNutrition ? hasNutritionAccess : hasSportAccess)} />}
                            </Text>
                          </HStack>
                          <HStack spacing={2} flexShrink={0}>
                            {link.to === "/coach/spaces" && <InvitationBadge count={spaces?.count} />}
                            {link.to === ROUTES.messaging && messagingUnreadCount ? (
                              <Badge className="byl-notify" minW="22px" h="22px" display="flex" alignItems="center" justifyContent="center" borderRadius="full" bg="red.500" color="white">
                                {messagingUnreadCount > 9 ? "9+" : messagingUnreadCount}
                              </Badge>
                            ) : null}
                            <Icon as={MdChevronRight} boxSize="18px" color={menuMuted} />
                          </HStack>
                        </HStack>
                      </MenuItem>
                    ))}

                    <Divider borderColor={menuBd} my={2} />

                    <Box px={2} pb={1}>
                      <Text
                        fontSize="xs"
                        textTransform="uppercase"
                        letterSpacing="0.08em"
                        color={menuMuted}
                        fontWeight="600"
                      >{t("settings.sections.preferences", "Préférences")}</Text>
                    </Box>

                    <MenuItem
                      as={Link}
                      to={settingsTo}
                      {...preloadInteractionProps(settingsTo)}
                      py={3}
                      px={3}
                      borderRadius="18px"
                      border="1px solid"
                      borderColor={isCurrentRoute(settingsTo) ? menuItemActiveBorder : menuItemBorder}
                      bg={isCurrentRoute(settingsTo) ? menuItemActiveBg : "transparent"}
                      fontWeight="600"
                      fontSize="md"
                      transition="all 0.2s ease"
                      _hover={{
                        bg: menuItemHover,
                        color: menuItemTextHover,
                        transform: "translateX(2px)",
                        boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                      }}
                      _focus={{
                        bg: menuItemHover,
                        color: menuItemTextHover,
                        boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                      }}
                    >
                      <HStack w="full" justify="space-between" spacing={3}>
                        <HStack spacing={3}>
                          <Flex
                            w="38px"
                            h="38px"
                            borderRadius="14px"
                            align="center"
                            justify="center"
                            bg={menuItemIconBg}
                            border="1px solid"
                            borderColor={menuItemIconBorder}
                            color={isCurrentRoute(settingsTo) ? mobileItemActiveText : menuItemTextHover}
                            flexShrink={0}
                          >
                            <Icon as={MdOutlineSettings} boxSize="18px" />
                          </Flex>
                          <Text fontWeight="600">{nav("nav.settings", "Paramètres")}</Text>
                        </HStack>
                        <Icon as={MdChevronRight} boxSize="18px" color={menuMuted} flexShrink={0} />
                      </HStack>
                    </MenuItem>

                    <MenuItem
                      onClick={handleThemeToggle}
                      py={3}
                      px={3}
                      borderRadius="18px"
                      border="1px solid"
                      borderColor={menuItemBorder}
                      fontWeight="600"
                      fontSize="md"
                      transition="all 0.2s ease"
                      _hover={{
                        bg: menuItemHover,
                        color: menuItemTextHover,
                        transform: "translateX(2px)",
                        boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                      }}
                      _focus={{
                        bg: menuItemHover,
                        color: menuItemTextHover,
                        boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                      }}
                    >
                      <HStack w="full" justify="space-between" spacing={3}>
                        <HStack spacing={3}>
                          <Flex
                            w="38px"
                            h="38px"
                            borderRadius="14px"
                            align="center"
                            justify="center"
                            bg={menuItemIconBg}
                            border="1px solid"
                            borderColor={menuItemIconBorder}
                            color={menuItemTextHover}
                            flexShrink={0}
                          >
                            <Icon as={colorMode === "light" ? MdOutlineDarkMode : MdOutlineLightMode} boxSize="18px" />
                          </Flex>
                          <Text fontWeight="600">{themeLabel}</Text>
                        </HStack>
                        <Icon as={MdChevronRight} boxSize="18px" color={menuMuted} flexShrink={0} />
                      </HStack>
                    </MenuItem>

                    <Box pt={1} px={2} display="flex" justifyContent="flex-start" sx={langFixSx}>
                      <LanguageSwitcher />
                    </Box>

                    <Divider borderColor={menuBd} my={2} />

                    <MenuItem
                      onClick={handleLogout}
                      py={3}
                      px={3}
                      borderRadius="18px"
                      border="1px solid"
                      borderColor={logoutBorderColor}
                      bg={logoutBg}
                      fontWeight="600"
                      fontSize="md"
                      color={logoutColor}
                      transition="all 0.2s ease"
                      _hover={{
                        bg: logoutHoverBg,
                        transform: "translateX(2px)",
                      }}
                      _focus={{ bg: logoutHoverBg }}
                    >
                      <HStack w="full" justify="space-between" spacing={3}>
                        <HStack spacing={3}>
                          <Flex
                            w="38px"
                            h="38px"
                            borderRadius="14px"
                            align="center"
                            justify="center"
                            bg={logoutIconBg}
                            border="1px solid"
                            borderColor={logoutIconBorder}
                            flexShrink={0}
                          >
                            <Icon as={MdOutlinePowerSettingsNew} boxSize="18px" />
                          </Flex>
                          <Text fontWeight="600">{nav("nav.logout", "Se déconnecter")}</Text>
                        </HStack>
                        <Icon as={MdChevronRight} boxSize="18px" color={logoutChevronColor} flexShrink={0} />
                      </HStack>
                    </MenuItem>
                  </VStack>
                </MenuList>
              </Portal>
                </Menu>
              </HStack>
          </HStack>
        ) : null}

        {isDesktop && isHome && !user && !isAuthPage && (
          <HStack spacing={2}>
            <Button
              as={Link}
              to={ROUTES.login}
              {...preloadInteractionProps(ROUTES.login)}
              variant="outline"
              borderRadius="16px"
              borderColor={actionBorder}
              bg={actionBg}
              color={headerText}
              size="sm"
            >
              {nav("nav.login", "Connexion")}
            </Button>
            <Button
              as={Link}
              to={ROUTES.register}
              {...preloadInteractionProps(ROUTES.register)}
              variant="outline"
              borderRadius="16px"
              borderColor={actionBorder}
              bg={actionBg}
              color={headerText}
              size="sm"
            >
              {nav("nav.register", "Inscription")}
            </Button>
          </HStack>
        )}

        {!isDesktop && !isAuthPage && (
          <HStack spacing={2}>
            {isClubOwner && <Box display={location.pathname === "/club-dashboard" || location.pathname.startsWith("/club-dashboard/") ? { base: "none", md: "block" } : "block"}>{renderQuickCoachActions({ compact: true })}</Box>}
            {user ? (
              <IconButton
                aria-label={menuLabel}
                position="relative"
                overflow="visible"
                icon={<Box as="span" display="inline-flex">
                  <HamburgerIcon />
                  <InvitationBadge count={invitationCount} corner />
                </Box>}
                borderRadius="16px"
                variant="outline"
                borderColor={actionBorder}
                bg={actionBg}
                color={headerText}
                onClick={mobileNav.onOpen}
              />
            ) : (
              <>
                <Button
                  as={Link}
                  to={ROUTES.login}
                  {...preloadInteractionProps(ROUTES.login)}
                  variant="outline"
                  borderRadius="16px"
                  borderColor={actionBorder}
                  bg={actionBg}
                  color={headerText}
                  size="sm"
                >
                  {nav("nav.login", "Connexion")}
                </Button>
                <Button
                  as={Link}
                  to={ROUTES.register}
                  {...preloadInteractionProps(ROUTES.register)}
                  variant="outline"
                  borderRadius="16px"
                  borderColor={actionBorder}
                  bg={actionBg}
                  color={headerText}
                  size="sm"
                >
                  {nav("nav.register", "Inscription")}
                </Button>
              </>
            )}
          </HStack>
        )}
      </Flex>

      {isCoachDashboard && (
        <Box aria-hidden="true" h={{ base: "64px", md: "61px" }} flexShrink={0} />
      )}

      <Drawer isOpen={mobileNav.isOpen} onClose={mobileNav.onClose} placement="right" size="xs">
        <DrawerOverlay bg={useColorModeValue("blackAlpha.400", "blackAlpha.700")} backdropFilter="blur(6px)" />
        <DrawerContent
          bg={mobileDrawerBg}
          backgroundImage={mobileDrawerAccent}
          color={menuFg}
          borderLeft="1px solid"
          borderColor={menuBd}
          boxShadow="2xl"
          backdropFilter="blur(18px)"
        >
          <DrawerCloseButton top={4} right={4} />
          <DrawerHeader
            pt={5}
            pb={4}
            borderBottom="1px solid"
            borderColor={menuBd}
          >
            <VStack align="start" spacing={1} pr={10}>
              <Text fontSize="lg" fontWeight="600" letterSpacing="-0.02em">
                {isClubContext ? nav("nav.club_menu", "Menu Club") : nav("nav.menu", "Menu")}
              </Text>
              <Text fontSize="sm" color={menuMuted}>
                {isClubContext
                  ? nav("nav.club_management_subtitle", "Pilotage de la structure")
                  : isNutritionOnlyCoach
                    ? "Espace nutrition"
                    : displayFirstName || displayFullName}
              </Text>
            </VStack>
          </DrawerHeader>

          <DrawerBody px={4} py={4}>
            <VStack align="stretch" spacing={4} mt={1} w="full">
              {showCoachUI && !isClubContext && (
                <Box
                  p={3}
                  borderRadius="22px"
                  bg={mobileSectionBg}
                  border="1px solid"
                  borderColor={mobileSectionBorder}
                  boxShadow={mobileSectionShadow}
                  backdropFilter="blur(14px)"
                >
                  <VStack align="stretch" spacing={3}>
                    <Text
                      fontSize="xs"
                      textTransform="uppercase"
                      letterSpacing="0.08em"
                      color={menuMuted}
                      fontWeight="600"
                    >
                      {t("dashboard.cards.eyebrow_actions", "Actions")}
                    </Text>
                    {renderQuickCoachActions({ compact: true, onAfterClick: mobileNav.onClose })}
                  </VStack>
                </Box>
              )}

              {isClient && (
                <Button
                  leftIcon={<AddIcon />}
                  borderRadius="16px"
                  bg={primaryActionBg}
                  color="white"
                  _hover={{ bg: primaryActionHoverBg }}
                  _active={{ bg: primaryActionActiveBg }}
                  {...preloadInteractionProps(ROUTES.clientQuestionnaire)}
                  onClick={goToClientQuestionnaire}
              >
                  {clientCustomProgramLabel}
                </Button>
              )}

              <Box
                p={3}
                borderRadius="22px"
                bg={mobileSectionBg}
                border="1px solid"
                borderColor={mobileSectionBorder}
                boxShadow={mobileSectionShadow}
                backdropFilter="blur(14px)"
              >
                <VStack align="stretch" spacing={2}>
                  <Text
                    px={1}
                    fontSize="xs"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    color={menuMuted}
                    fontWeight="600"
                  >
                    {isClubContext ? nav("nav.club_space", "Espace Club") : "Navigation"}
                  </Text>

                  {linksToShow.map((link) => (
                    <Button
                      as={Link}
                      to={withAdminCoach(link.to)}
                      {...preloadInteractionProps(link.to)}
                      variant="ghost"
                      justifyContent="space-between"
                      w="full"
                      key={link.to}
                      onClick={mobileNav.onClose}
                      h="auto"
                      minH="58px"
                      px={3}
                      py={3}
                      borderRadius="18px"
                      border="1px solid"
                      borderColor={isCurrentRoute(link.to) ? mobileItemActiveBorder : mobileItemBorder}
                      bg={isCurrentRoute(link.to) ? mobileItemActiveGradient : mobileItemBg}
                      color={isCurrentRoute(link.to) ? mobileItemActiveText : menuFg}
                      fontWeight="600"
                      transition="all 0.2s ease"
                      _hover={{
                        bg: mobileItemHover,
                        color: mobileItemTextHover,
                        transform: "translateX(2px)",
                        boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                      }}
                      _active={{ bg: mobileItemActiveBg }}
                    >
                      <HStack spacing={3} align="center">
                        <Flex
                          w="38px"
                          h="38px"
                          borderRadius="14px"
                          align="center"
                          justify="center"
                          bg={mobileIconBg}
                          border="1px solid"
                          borderColor={mobileIconBorder}
                          color={isCurrentRoute(link.to) ? mobileItemActiveText : mobileItemTextHover}
                          flexShrink={0}
                        >
                          <Icon as={link.icon} boxSize="18px" />
                        </Flex>
                        <Text fontWeight="600" textAlign="left" whiteSpace="normal" lineHeight="1.2">
                          {link.label}
                              {showCoachUI && [ROUTES.coachNutrition, ROUTES.coachPrograms, ROUTES.exerciseBank].includes(link.to) && <PlanInclusionBadge included={isAdmin || (link.to === ROUTES.coachNutrition ? hasNutritionAccess : hasSportAccess)} />}
                        </Text>
                      </HStack>
                      <HStack spacing={2} flexShrink={0}>
                        {link.to === "/coach/spaces" && <InvitationBadge count={spaces?.count} />}
                        {link.to === ROUTES.messaging && messagingUnreadCount ? (
                          <Badge className="byl-notify" minW="22px" h="22px" display="flex" alignItems="center" justifyContent="center" borderRadius="full" bg="red.500" color="white">
                            {messagingUnreadCount > 9 ? "9+" : messagingUnreadCount}
                          </Badge>
                        ) : null}
                        <Icon as={MdChevronRight} boxSize="18px" color={menuMuted} />
                      </HStack>
                    </Button>
                  ))}
                </VStack>
              </Box>

              <Box
                p={3}
                borderRadius="22px"
                bg={mobileSectionBg}
                border="1px solid"
                borderColor={mobileSectionBorder}
                boxShadow={mobileSectionShadow}
                backdropFilter="blur(14px)"
              >
                <VStack align="stretch" spacing={2}>
                  <Text
                    px={1}
                    fontSize="xs"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    color={menuMuted}
                    fontWeight="600"
                  >{t("settings.sections.preferences", "Préférences")}</Text>

                  {isAdmin && (
                    <FormControl display="flex" alignItems="center" px={2} py={2}>
                      <FormLabel htmlFor="toggle-admin-mobile" mb="0" flex="1" fontWeight="600">
                        {nav("nav.admin_view_mobile", "Vue Admin")}
                      </FormLabel>
                      <Switch
                        id="toggle-admin-mobile"
                        isChecked={adminSwitchChecked}
                        onChange={() => {
                          const goAdmin = !adminSwitchChecked;
                          setViewAs(goAdmin ? "admin" : "coach");
                          mobileNav.onClose();
                          navigate(goAdmin ? ROUTES.admin : withAdminCoach(ROUTES.coachDashboard));
                        }}
                        colorScheme="yellow"
                      />
                    </FormControl>
                  )}

                  <Button
                    as={Link}
                    to={settingsTo}
                    {...preloadInteractionProps(settingsTo)}
                    variant="ghost"
                    justifyContent="space-between"
                    w="full"
                    h="auto"
                    minH="54px"
                    px={3}
                    py={3}
                    borderRadius="18px"
                    border="1px solid"
                    borderColor={isCurrentRoute(settingsTo) ? mobileItemActiveBorder : mobileItemBorder}
                    bg={isCurrentRoute(settingsTo) ? mobileItemActiveGradient : mobileItemBg}
                    fontWeight="600"
                    onClick={mobileNav.onClose}
                    transition="all 0.2s ease"
                    _hover={{
                      bg: mobileItemHover,
                      color: mobileItemTextHover,
                      transform: "translateX(2px)",
                      boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                    }}
                    _active={{ bg: mobileItemActiveBg }}
                  >
                    <HStack spacing={3} align="center">
                      <Flex
                        w="38px"
                        h="38px"
                        borderRadius="14px"
                        align="center"
                        justify="center"
                        bg={mobileIconBg}
                        border="1px solid"
                        borderColor={mobileIconBorder}
                        color={isCurrentRoute(settingsTo) ? mobileItemActiveText : mobileItemTextHover}
                        flexShrink={0}
                      >
                        <Icon as={MdOutlineSettings} boxSize="18px" />
                      </Flex>
                      <Text fontWeight="600">{nav("nav.settings", "Paramètres")}</Text>
                    </HStack>
                    <Icon as={MdChevronRight} boxSize="18px" color={menuMuted} />
                  </Button>

                  <Button
                    onClick={handleThemeToggle}
                    variant="ghost"
                    justifyContent="space-between"
                    w="full"
                    h="auto"
                    minH="54px"
                    px={3}
                    py={3}
                    borderRadius="18px"
                    border="1px solid"
                    borderColor={mobileItemBorder}
                    bg={mobileItemBg}
                    fontWeight="600"
                    transition="all 0.2s ease"
                    _hover={{
                      bg: mobileItemHover,
                      color: mobileItemTextHover,
                      transform: "translateX(2px)",
                      boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
                    }}
                    _active={{ bg: mobileItemActiveBg }}
                  >
                    <HStack spacing={3} align="center">
                      <Flex
                        w="38px"
                        h="38px"
                        borderRadius="14px"
                        align="center"
                        justify="center"
                        bg={mobileIconBg}
                        border="1px solid"
                        borderColor={mobileIconBorder}
                        color={mobileItemTextHover}
                        flexShrink={0}
                      >
                        <Icon as={colorMode === "light" ? MdOutlineDarkMode : MdOutlineLightMode} boxSize="18px" />
                      </Flex>
                      <Text fontWeight="600">{themeLabel}</Text>
                    </HStack>
                    <Icon as={MdChevronRight} boxSize="18px" color={menuMuted} />
                  </Button>

                  <Box w="full" display="flex" justifyContent="flex-start" px={1} pt={1} sx={langFixSx}>
                    <LanguageSwitcher />
                  </Box>
                </VStack>
              </Box>

              <Button
                variant="ghost"
                justifyContent="space-between"
                w="full"
                h="auto"
                minH="56px"
                px={3}
                py={3}
                borderRadius="18px"
                border="1px solid"
                borderColor={useColorModeValue("rgba(239,68,68,0.14)", "rgba(252,165,165,0.20)")}
                bg={useColorModeValue("rgba(239,68,68,0.04)", "rgba(239,68,68,0.08)")}
                fontWeight="600"
                color={useColorModeValue("red.500", "red.300")}
                onClick={() => {
                  handleLogout();
                  mobileNav.onClose();
                }}
                transition="all 0.2s ease"
                _hover={{
                  bg: useColorModeValue("rgba(239,68,68,0.10)", "rgba(239,68,68,0.14)"),
                  transform: "translateX(2px)",
                }}
                _active={{ bg: useColorModeValue("rgba(239,68,68,0.12)", "rgba(239,68,68,0.18)") }}
              >
                <HStack spacing={3} align="center">
                  <Flex
                    w="38px"
                    h="38px"
                    borderRadius="14px"
                    align="center"
                    justify="center"
                    bg={useColorModeValue("rgba(239,68,68,0.08)", "rgba(239,68,68,0.14)")}
                    border="1px solid"
                    borderColor={useColorModeValue("rgba(239,68,68,0.18)", "rgba(252,165,165,0.22)")}
                    flexShrink={0}
                  >
                    <Icon as={MdOutlinePowerSettingsNew} boxSize="18px" />
                  </Flex>
                  <Text fontWeight="600">{nav("nav.logout", "Déconnexion")}</Text>
                </HStack>
                <Icon as={MdChevronRight} boxSize="18px" color={useColorModeValue("red.300", "red.200")} />
              </Button>
            </VStack>
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      {showCoachUI && clientModal.isOpen && (
        <Modal isOpen={clientModal.isOpen} onClose={clientModal.onClose} isCentered scrollBehavior="inside" size="xl">
          <ModalOverlay />
          <ModalContent borderRadius="24px">
            <ModalHeader>{nav("nav.new_client", "Nouveau client")}{isClubOwner && <Text fontSize="sm" fontWeight="normal" mt={1}>{user.clubName}</Text>}</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <React.Suspense fallback={<Box minH="180px" />}>
                <ClientCreation onClose={clientModal.onClose} ownerUid={isClubOwner ? user.uid : adminCoachId} clubId={isClubOwner ? user.clubId : undefined} clubName={isClubOwner ? user.clubName : undefined} />
              </React.Suspense>
            </ModalBody>
          </ModalContent>
        </Modal>
      )}

      {nutritionModal.isOpen && <React.Suspense fallback={<Box />}>
        <NutritionQuickCreateModal isOpen onClose={nutritionModal.onClose} user={user} ownerUid={user?.uid} clientLimit={user?.clientLimit} navigate={navigate} toast={toast} />
      </React.Suspense>}
      <Modal isOpen={choiceModal.isOpen} onClose={choiceModal.onClose} isCentered>
        <ModalOverlay />
        <ModalContent
          bg={menuPanelBg}
          color={menuFg}
          borderRadius="24px"
          border="1px solid"
          borderColor={menuBd}
        >
          <ModalHeader>
            {isClient
              ? clientCustomProgramLabel
              : nav("nav.new", "Nouveau")}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} py={4}>
              {isClubOwner && (
                <>
                  {[
                    [nav("nav.new_appointment", "Nouveau rendez-vous"), MdOutlineCalendarMonth, () => navigate(`${ROUTES.clubDashboard}?quickAction=plan`)],
                    [nav("nav.new_client", "Nouveau client"), MdOutlinePeopleAlt, () => { loadClientCreation().catch(() => {}); clientModal.onOpen(); }],
                    [nav("nav.create_pro", "Créer un pro"), MdOutlinePerson, () => navigate(`${ROUTES.clubDashboard}?quickAction=pro`)],
                    [nav("nav.new_program_manual", "Nouveau programme manuel"), MdOutlineFitnessCenter, () => navigate(ROUTES.coachBuilderNew)],
                    ...(hasSportAccess ? [[nav("nav.new_program_guided", "Nouveau programme guidé"), MdAutoAwesome, () => navigate(ROUTES.autoQuestionnaire)]] : []),
                    [nav("nav.new_nutrition_followup", "Nouveau suivi diététique"), MdOutlineNoteAdd, nutritionModal.onOpen],
                  ].map(([label, ActionIcon, action]) => (
                    <Button
                      key={label}
                      w="full"
                      variant="outline"
                      borderRadius="16px"
                      leftIcon={<Icon as={ActionIcon} />}
                      borderColor={modalActionBorder}
                      bg={modalActionBg}
                      transition="all 0.18s ease"
                      _hover={{
                        bg: modalActionHoverBg,
                        borderColor: modalActionHoverBorder,
                        transform: "translateY(-1px)",
                        boxShadow: modalActionHoverShadow,
                      }}
                      onClick={() => {
                        choiceModal.onClose();
                        mobileNav.onClose();
                        action();
                      }}
                    >
                      {label}
                    </Button>
                  ))}
                </>
              )}
              {showCoachUI && !isClubOwner && (
                <>
                  {(hasSportAccess || hasNutritionAccess || isAdmin) && (
                    <Button
                      w="full"
                      borderRadius="16px"
                      variant="outline"
                      leftIcon={<Icon as={MdOutlineCalendarMonth} />}
                      borderColor={modalActionBorder}
                      bg={modalActionBg}
                      transition="all 0.18s ease"
                      _hover={{
                        bg: modalActionHoverBg,
                        borderColor: modalActionHoverBorder,
                        transform: "translateY(-1px)",
                        boxShadow: modalActionHoverShadow,
                      }}
                      {...preloadInteractionProps(ROUTES.coachDashboard)}
                      onClick={() => {
                        choiceModal.onClose();
                        navigate(withAdminCoach(`${ROUTES.coachDashboard}?quickAction=plan`));
                      }}
                    >
                      {nav("nav.new_appointment", "Nouveau rendez-vous")}
                    </Button>
                  )}
                  {hasSportAccess && (<Button isDisabled={!(hasSportAccess)}
                    w="full"
                    borderRadius="16px"
                    variant="outline"
                    leftIcon={<Icon as={MdOutlineFitnessCenter} />}
                    borderColor={modalActionBorder}
                    bg={modalActionBg}
                    transition="all 0.18s ease"
                    _hover={{
                      bg: modalActionHoverBg,
                      borderColor: modalActionHoverBorder,
                      transform: "translateY(-1px)",
                      boxShadow: modalActionHoverShadow,
                    }}
                    {...preloadInteractionProps(ROUTES.coachBuilderNew)}
                    onClick={() => {
                      choiceModal.onClose();
                      navigate(withAdminCoach(ROUTES.coachBuilderNew));
                    }}
                  >
                    {nav("nav.new_program_manual", "Nouveau programme manuel")} <PlanInclusionBadge included={hasSportAccess} />
                  </Button>)}

                  {hasSportAccess && (<Button isDisabled={!(hasSportAccess && guidedProgramAllowed)}
                      variant="outline"
                      w="full"
                      borderRadius="16px"
                      leftIcon={<Icon as={MdAutoAwesome} />}
                      borderColor={modalActionBorder}
                      bg={modalActionBg}
                      transition="all 0.18s ease"
                      _hover={{
                        bg: modalActionHoverBg,
                        borderColor: modalActionHoverBorder,
                        transform: "translateY(-1px)",
                        boxShadow: modalActionHoverShadow,
                      }}
                      {...preloadInteractionProps(ROUTES.autoQuestionnaire)}
                      onClick={() => {
                        choiceModal.onClose();
                        mobileNav.onClose();
                        navigate(withAdminCoach(ROUTES.autoQuestionnaire));
                      }}
                    >
                      {nav("nav.new_program_guided", "Nouveau programme guidé")} <PlanInclusionBadge included={guidedProgramAllowed} />
                    </Button>)}

                  {hasSportAccess && (
                  <Button
                    variant="outline"
                    w="full"
                    borderRadius="16px"
                    leftIcon={<Icon as={MdOutlinePeopleAlt} />}
                    borderColor={modalActionBorder}
                    bg={modalActionBg}
                    transition="all 0.18s ease"
                    _hover={{
                      bg: modalActionHoverBg,
                      borderColor: modalActionHoverBorder,
                      transform: "translateY(-1px)",
                      boxShadow: modalActionHoverShadow,
                    }}
                    onClick={() => {
                      loadClientCreation().catch(() => {});
                      choiceModal.onClose();
                      clientModal.onOpen();
                    }}
                  >
                    {nav("nav.new_client", "Nouveau client")}
                  </Button>
                  )}

                  {hasNutritionAccess && (<Button isDisabled={!(hasNutritionAccess)}
                      variant="outline"
                      w="full"
                      borderRadius="16px"
                      leftIcon={<Icon as={MdOutlineNoteAdd} />}
                      borderColor={modalActionBorder}
                      bg={modalActionBg}
                      transition="all 0.18s ease"
                      _hover={{
                        bg: modalActionHoverBg,
                        borderColor: modalActionHoverBorder,
                        transform: "translateY(-1px)",
                        boxShadow: modalActionHoverShadow,
                      }}
                      {...preloadInteractionProps(`${ROUTES.coachNutrition}?new=1`)}
                      onClick={() => {
                        choiceModal.onClose();
                        navigate(withAdminCoach(`${ROUTES.coachNutrition}?new=1`));
                      }}
                    >
                      {nav("nav.new_nutrition_followup", "Nouveau suivi diététique")} <PlanInclusionBadge included={hasNutritionAccess} />
                    </Button>)}
                </>
              )}

              {isClient && (
                <Button
                  variant="solid"
                  w="full"
                  borderRadius="16px"
                  {...preloadInteractionProps(ROUTES.clientQuestionnaire)}
                  onClick={goToClientQuestionnaire}
                >
                  {nav("nav.build_my_program", "Construire mon programme")}
                </Button>
              )}
            </VStack>
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
}
