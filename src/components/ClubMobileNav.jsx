import { useState, useEffect } from "react";
import { MOBILE_NAV_BOTTOM, MOBILE_DOCK_DARK, dockSelection, newActionIcon } from "../styles/mobileDock";
import { Box, Button, Icon, SimpleGrid, Text, useColorModeValue, usePrefersReducedMotion } from "@chakra-ui/react";
import { AddIcon } from "@chakra-ui/icons";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MdOutlineHome, MdOutlineCalendarMonth, MdOutlineNoteAdd, MdOutlinePeopleAlt } from "react-icons/md";
export { CLUB_MOBILE_NAV_PREFIXES } from "./mobileNavPaths.js";

function preserveClubQuery(path, search) {
  const current = new URLSearchParams(search || "");
  const clubId = current.get("clubId");
  const adminClubId = current.get("adminClubId");
  if (!clubId && !adminClubId) return path;

  const [pathAndQuery, hash = ""] = String(path).split("#");
  const [pathname, query = ""] = pathAndQuery.split("?");
  const next = new URLSearchParams(query);
  if (clubId) next.set("clubId", clubId);
  if (adminClubId) next.set("adminClubId", adminClubId);

  const queryString = next.toString();
  return `${pathname}${queryString ? `?${queryString}` : ""}${hash ? `#${hash}` : ""}`;
}

export default function ClubMobileNav() {
  const { t } = useTranslation();
  const [newOpen, setNewOpen] = useState(false);
  useEffect(() => {
    const sync = event => setNewOpen(event.detail === true);
    window.addEventListener("club-new-visibility", sync);
    return () => window.removeEventListener("club-new-visibility", sync);
  }, []);
  const reducedMotion = usePrefersReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();
  const bg = useColorModeValue("rgba(255,255,255,0.94)", MOBILE_DOCK_DARK.surface);
  const border = useColorModeValue("rgba(15,23,42,0.12)", MOBILE_DOCK_DARK.border);
  const active = useColorModeValue("#0F172A", MOBILE_DOCK_DARK.selected);
  const shadow = useColorModeValue("0 18px 44px rgba(15,23,42,0.16)", "0 18px 44px rgba(0,0,0,0.44)");
  const fabBorder = useColorModeValue("rgba(255,255,255,0.95)", MOBILE_DOCK_DARK.actionBorder);
  const fabShadow = useColorModeValue("0 16px 32px rgba(37,99,235,0.34)", "0 18px 34px rgba(0,0,0,0.48)");
  const actionGradient = "action";
  const items = [
    {label:t("auto.Clientdashboard.accueil", "Accueil"), icon:MdOutlineHome, path:"/club-dashboard"},
    {label:t("clubDashboard.actions.calendar", "Calendrier"), icon:MdOutlineCalendarMonth, path:"/club-dashboard/calendrier"},
    {label:t("nav.new", "Nouveau"), icon:AddIcon},
    {label:t("clubDashboard.tools.management", "Gestion"), icon:MdOutlineNoteAdd, path:"/club-dashboard/actions-groupees"},
    {label:t("auto.CoachMobileNav.clients", "Clients"), icon:MdOutlinePeopleAlt, path:"/club-dashboard/clients"},
  ];
  const activeIndex = items.findIndex(item => item.path === location.pathname || (item.path === '/club-dashboard/actions-groupees' && ['offres','journal','audit','alertes','exports','objectifs'].some(path => location.pathname === `/club-dashboard/${path}`)));
  return <Box data-tour="club-mobile-nav" as="nav" aria-label={t("nav.menu", "Menu")} display={{base:"block", md:"none"}} position="fixed" left={{ base: 1, sm: 3 }} right={{ base: 1, sm: 3 }} bottom={MOBILE_NAV_BOTTOM} zIndex={1200} bg={bg} border="1px solid" borderColor={border} borderRadius="24px" boxShadow={shadow} backdropFilter="blur(18px)" p={2} data-testid="club-mobile-nav">
    <SimpleGrid columns={5} spacing={1} sx={dockSelection(items.length, activeIndex, active)}>{items.map((item, index) => {
      const selected = index === activeIndex;
      return <Button as={item.path ? RouterLink : "button"} to={item.path ? preserveClubQuery(item.path, location.search) : undefined} key={item.label} aria-label={item.label} aria-current={selected ? 'page' : undefined} aria-haspopup={!item.path ? "dialog" : undefined} aria-expanded={!item.path ? newOpen : undefined} variant="ghost" size="sm" minH="60px" h="auto" py={2} minW={0} px={1} borderRadius={item.path ? "18px" : "20px"} flexDirection="column" gap={1} bg={!item.path ? actionGradient : 'transparent'} boxShadow={!item.path ? fabShadow : 'none'} border={!item.path ? '1px solid' : '0'} borderColor={!item.path ? fabBorder : 'transparent'} color="white" _hover={{bg: !item.path ? actionGradient : undefined, color:'white', filter: !item.path ? 'brightness(1.08)' : 'none'}} onClick={(event) => {
        if (!item.path) { window.dispatchEvent(new Event('club-open-new')); return; }
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        const target = preserveClubQuery(item.path, location.search);
        if (`${location.pathname}${location.search}` === target) window.scrollTo({top:0, behavior:reducedMotion ? 'auto' : 'smooth'});
        else navigate(target);
      }}><Icon as={item.icon} boxSize={item.path ? '18px' : '24px'} sx={!item.path ? newActionIcon(newOpen) : undefined} /><Text as="span" fontSize="clamp(0.6875rem, 3vw, 0.75rem)" fontWeight="600" lineHeight="1.2" noOfLines={1} textAlign="center">{item.label}</Text></Button>;
    })}</SimpleGrid>
  </Box>;
}
