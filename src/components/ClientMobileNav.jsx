import { MOBILE_NAV_BOTTOM, MOBILE_DOCK_DARK } from "../styles/mobileDock";
import React from "react";
import { Box, Button, Icon, SimpleGrid, Text, useColorModeValue } from "@chakra-ui/react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  MdOutlineHome,
  MdOutlineFitnessCenter,
  MdOutlineInsights,
  MdOutlineRestaurantMenu,
} from "react-icons/md";
import { CLIENT_MOBILE_NAV_PATHS } from "./mobileNavPaths.js";

export { CLIENT_MOBILE_NAV_PATHS };

const ROUTE_PRELOADS = {
  "/user-dashboard": () => import("./Clientdashboard.jsx"),
  "/mes-programmes": () => import("../pages/MyPrograms.jsx"),
  "/nutrition": () => import("../pages/ClientNutritionPage.jsx"),
  "/statistiques": () => import("../pages/StatisticsPageClient.jsx"),
};

export default function ClientMobileNav() {
  const { t } = useTranslation();
  const location = useLocation();
  const activeBg = useColorModeValue("#0F172A", MOBILE_DOCK_DARK.selected);
  const activeHoverBg = useColorModeValue("#1E293B", MOBILE_DOCK_DARK.selectedHover);
  const textColor = useColorModeValue("#0F172A", "white");
  const borderColor = useColorModeValue("rgba(15,23,42,0.12)", MOBILE_DOCK_DARK.border);
  const bg = useColorModeValue("rgba(255,255,255,0.94)", MOBILE_DOCK_DARK.surface);
  const ghostHover = useColorModeValue("rgba(15,23,42,0.06)", "rgba(255,255,255,0.08)");
  const shadow = useColorModeValue(
    "0 18px 44px rgba(15,23,42,0.16)",
    "0 18px 44px rgba(0,0,0,0.44)"
  );

  const items = [
    { label: t("auto.Clientdashboard.accueil", "Accueil"), icon: MdOutlineHome, path: "/user-dashboard" },
    { label: t("auto.Clientdashboard.programmes", "Programmes"), icon: MdOutlineFitnessCenter, path: "/mes-programmes" },
    { label: t("nutrition.title", "Nutrition"), icon: MdOutlineRestaurantMenu, path: "/nutrition" },
    { label: t("auto.Clientdashboard.stats", "Stats"), icon: MdOutlineInsights, path: "/statistiques" },
  ];
  const preloadPath = React.useCallback((path = "") => {
    const pathname = String(path).split("?")[0].split("#")[0];
    ROUTE_PRELOADS[pathname]?.().catch(() => {});
  }, []);

  return (
    <Box as="nav" aria-label={t("nav.menu", "Menu")} data-tour="client-mobile-nav"
      display={{ base: "block", md: "none" }}
      position="fixed"
      left={{ base: 1, sm: 3 }}
      right={{ base: 1, sm: 3 }}
      bottom={MOBILE_NAV_BOTTOM}
      zIndex={1200}
      bg={bg}
      border="1px solid"
      borderColor={borderColor}
      borderRadius="24px"
      boxShadow={shadow}
      backdropFilter="blur(18px)"
      px={2}
      py={2}
      data-testid="client-mobile-nav"
    >
      <SimpleGrid columns={4} spacing={1}>
        {items.map((item) => {
          const isActive = location.pathname === item.path || (item.path === "/user-dashboard" && location.pathname === "/client-dashboard") || (item.path === "/nutrition" && location.pathname.startsWith("/nutrition/"));
          return (
            <Button
              as={RouterLink}
              to={item.path}
              aria-current={isActive ? "page" : undefined}
              aria-label={item.label}
              key={item.path}
              variant={isActive ? "solid" : "ghost"}
              size="sm"
              minH="60px" h="auto" py={2}
              borderRadius="18px"
              px={1}
              flexDirection="column"
              gap={1}
              bg={isActive ? activeBg : "transparent"}
              color={isActive ? "white" : textColor}
              _hover={{ bg: isActive ? activeHoverBg : ghostHover }}
              onMouseEnter={() => preloadPath(item.path)}
              onTouchStart={() => preloadPath(item.path)}
              onPointerDown={() => preloadPath(item.path)}
              onFocus={() => preloadPath(item.path)}
            >
              <Icon as={item.icon} boxSize="18px" />
              <Text as="span" fontSize="clamp(0.6875rem, 3vw, 0.75rem)" fontWeight="600" lineHeight="1.2" noOfLines={1} textAlign="center">
                {item.label}
              </Text>
            </Button>
          );
        })}
      </SimpleGrid>
    </Box>
  );
}
