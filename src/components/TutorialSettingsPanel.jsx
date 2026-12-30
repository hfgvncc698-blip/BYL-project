import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Accordion,
  AccordionButton,
  AccordionIcon,
  AccordionItem,
  AccordionPanel,
  Button,
  Circle,
  Heading,
  Icon,
  SimpleGrid,
  Text,
  useColorModeValue,
  usePrefersReducedMotion,
} from "@chakra-ui/react";
import { useTranslation } from "react-i18next";
import { MdOutlineAutoAwesome } from "react-icons/md";
import {
  CLIENT_TUTORIAL_SHORTCUTS,
  CLUB_TUTORIAL_SHORTCUTS,
  COACH_TUTORIAL_SHORTCUTS,
  getGuidedTutorialRoute,
  startGuidedTutorial,
} from "./GuidedTutorial";

export default function TutorialSettingsPanel({
  role = "client",
  cardBg,
  borderColor,
  textColor,
  mutedText,
  hiddenShortcutIds = [],
  shortcutLabelOverrides = {},
}) {
  const navigate = useNavigate();
  const reduceMotion = usePrefersReducedMotion();
  const { t } = useTranslation();
  const hidden = new Set(hiddenShortcutIds);
  const source =
    role === "club"
      ? CLUB_TUTORIAL_SHORTCUTS
      : role === "coach"
      ? COACH_TUTORIAL_SHORTCUTS
      : CLIENT_TUTORIAL_SHORTCUTS;
  const shortcuts = source
    .filter((shortcut) => !hidden.has(shortcut.id))
    .map((shortcut) => ({
      ...shortcut,
      label:
        shortcutLabelOverrides[shortcut.id] ||
        t(shortcut.labelKey, shortcut.fallback || shortcut.id),
    }));
  const fallbackBg = useColorModeValue("white", "#0F172A");
  const fallbackBorder = useColorModeValue("rgba(15,23,42,0.10)", "rgba(255,255,255,0.14)");
  const softBg = useColorModeValue("rgba(59,130,246,0.10)", "rgba(96,165,250,0.14)");
  const openShortcut = (shortcutId) => {
    startGuidedTutorial(shortcutId);
    const targetRoute = getGuidedTutorialRoute(shortcutId, role);
    if (targetRoute && window.location.pathname !== targetRoute) {
      navigate(targetRoute);
    }
  };

  return (
    <Accordion
      key={role}
      allowToggle
      reduceMotion={reduceMotion}
      alignSelf="start"
      data-tour="tutorial-settings"
      bg={cardBg || fallbackBg}
      borderRadius="22px"
      border="1px solid"
      borderColor={borderColor || fallbackBorder}
      overflow="hidden"
    >
      <AccordionItem border="none">
        <Heading as="h2" size="md" color={textColor}>
          <AccordionButton
            px={{ base: 5, md: 6 }}
            py={4}
            gap={3}
            fontSize="inherit"
            fontWeight="inherit"
            textAlign="start"
            _focusVisible={{ boxShadow: "inset 0 0 0 2px currentColor", borderRadius: "22px" }}
          >
            <Circle as="span" size="42px" bg={softBg} color="#3B82F6" flexShrink={0}>
              <Icon as={MdOutlineAutoAwesome} boxSize="20px" />
            </Circle>
            <Text as="span" flex="1">{t("auto.TutorialSettingsPanel.didacticiel", "Didacticiel")}</Text>
            <AccordionIcon />
          </AccordionButton>
        </Heading>
        <AccordionPanel px={{ base: 5, md: 6 }} pt={0} pb={5}>
          <Text mb={4} color={mutedText}>{t("auto.TutorialSettingsPanel.relancez_uniquement_la_partie_dont_vous_avez_besoi", "Relancez uniquement la partie dont vous avez besoin. Le guide vous emmène sur la bonne page et met l'élément concerné en surbrillance.")}</Text>
          <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
            {shortcuts.map((shortcut) => (
              <Button
                key={shortcut.id}
                borderRadius="full"
                variant="outline"
                justifyContent="flex-start"
                minH="44px"
                h="auto"
                py={2}
                whiteSpace="normal"
                textAlign="start"
                onClick={() => openShortcut(shortcut.id)}
              >
                {shortcut.label}
              </Button>
            ))}
          </SimpleGrid>
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  );
}
