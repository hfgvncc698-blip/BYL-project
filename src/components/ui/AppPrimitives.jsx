import React from "react";
import {
  Box,
  Link as ChakraLink,
  Circle,
  Flex,
  Heading,
  Icon,
  IconButton,
  Text,
} from "@chakra-ui/react";
import { ChevronRightIcon } from "@chakra-ui/icons";
import { Link } from "react-router-dom";
import { useAppTheme } from "../../styles/appTheme";

export function AppIconBadge({ icon, accent, variant = "section", ...props }) {
  const theme = useAppTheme();
  const isSection = variant === "section";

  return (
    <Circle
      size={isSection ? "40px" : "44px"}
      borderRadius={isSection ? "full" : "14px"}
      bg={theme.surfaceSoft}
      color={accent || theme.accentBlue}
      border="1px solid"
      borderColor={theme.borderColor}
      flexShrink={0}
      {...props}
    >
      <Icon as={icon} boxSize="20px" aria-hidden="true" />
    </Circle>
  );
}

export function AppNavigationArrow({ to, onClick, label, ...placementProps }) {
  const theme = useAppTheme();
  const controlProps = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    w: "44px",
    minW: "44px",
    h: "44px",
    p: 0,
    borderRadius: "full",
    border: 0,
    bg: "transparent",
    color: theme.textColor,
    textDecoration: "none",
    cursor: "pointer",
    transition: "background-color 140ms ease, color 140ms ease",
    _hover: {
      bg: "actionTint",
      color: "actionInk",
      textDecoration: "none",
    },
    _active: {
      bg: "actionTintHover",
      color: "actionInk",
    },
    _focusVisible: {
      bg: "actionTint",
      color: "actionInk",
      outline: "2px solid",
      outlineColor: "actionInk",
      outlineOffset: "2px",
    },
  };

  if (to) {
    return (
      <ChakraLink
        as={Link}
        to={to}
        aria-label={label}
        onClick={onClick}
        {...placementProps}
        {...controlProps}
      >
        <ChevronRightIcon boxSize="20px" />
      </ChakraLink>
    );
  }

  return (
    <IconButton
      aria-label={label}
      icon={<ChevronRightIcon boxSize="20px" />}
      variant="ghost"
      onClick={onClick}
      {...placementProps}
      {...controlProps}
    />
  );
}

export function AppSurface({ children, variant = "card", ...props }) {
  const theme = useAppTheme();
  const isTile = variant === "tile";

  return (
    <Box
      bg={isTile ? theme.surfaceSoft : theme.surfaceBgStrong}
      border="1px solid"
      borderColor={theme.borderColor}
      borderRadius={isTile ? "20px" : "22px"}
      boxShadow={isTile ? "none" : theme.cardProps.boxShadow}
      position="relative"
      overflow="hidden"
      {...props}
    >
      {children}
    </Box>
  );
}

export function AppSectionHeader({
  icon,
  iconAccent,
  title,
  subtitle,
  titleRoute,
  action,
  headingAs = "h2",
  ...props
}) {
  const theme = useAppTheme();

  return (
    <Flex align="center" justify="space-between" gap={3} flexWrap="wrap" {...props}>
      <Flex align="center" gap={3} minW={0} flex="1 1 auto">
        {icon ? <AppIconBadge icon={icon} accent={iconAccent} variant="section" /> : null}
        <Box minW={0}>
          <Heading
            as={titleRoute ? Link : headingAs}
            to={titleRoute}
            size="md"
            color={theme.textColor}

            lineHeight="1.15"
            letterSpacing="-0.02em"
            textDecoration="none"
            _hover={titleRoute ? { color: theme.textColor, textDecoration: "underline" } : undefined}
          >
            {title}
          </Heading>
          {subtitle ? (
            <Text mt={1} color={theme.mutedText} fontSize="sm" lineHeight="1.5">
              {subtitle}
            </Text>
          ) : null}
        </Box>
      </Flex>
      <Flex align="center" gap={2} flexShrink={0}>
        {action}
        {titleRoute ? <AppNavigationArrow to={titleRoute} label={title} /> : null}
      </Flex>
    </Flex>
  );
}

export function AppMetricValue({ children, ...props }) {
  const theme = useAppTheme();
  return (
    <Text
      textStyle="metric"
      color={theme.textColor}
      {...props}
    >
      {children}
    </Text>
  );
}

export function AppMetricTile({ icon, accent, title, subtitle, value, to, onOpen, ...props }) {
  const theme = useAppTheme();
  const hasNavigation = Boolean(to || onOpen);

  return (
    <AppSurface data-lift={hasNavigation || undefined} variant="tile" minH="156px" p={3.5} {...props}>
      {hasNavigation ? (
        <AppNavigationArrow
          to={to}
          onClick={onOpen}
          label={title}
          position="absolute"
          top={3.5}
          right={3.5}
        />
      ) : null}
      <Flex direction="column" h="100%">
        <Flex align="center" gap={3} pr={hasNavigation ? 12 : 0}>
          {icon ? <AppIconBadge icon={icon} accent={accent} variant="tile" /> : null}
          <Box minW={0}>
            <Text color={theme.textColor} fontWeight="title" fontSize="md" lineHeight="1.15" noOfLines={2}>
              {title}
            </Text>
            {subtitle ? <AppSupportingText mt={1} noOfLines={2}>{subtitle}</AppSupportingText> : null}
          </Box>
        </Flex>
        <AppMetricValue mt="auto" pt={4}>{value}</AppMetricValue>
      </Flex>
    </AppSurface>
  );
}

export function AppSupportingText({ children, ...props }) {
  const theme = useAppTheme();
  return (
    <Text textStyle="caption" color={theme.mutedText} {...props}>
      {children}
    </Text>
  );
}
