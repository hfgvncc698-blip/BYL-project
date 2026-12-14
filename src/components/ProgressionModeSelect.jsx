import React from "react";
import { Box, Text, useColorModeValue } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";
import fr from "../i18n/locales/fr/common.json";

const modes = ["manual", "assisted", "auto"];

export default function ProgressionModeSelect({ value, onChange, disabled, compact = false }) {
  const { t } = useTranslation("common");
  const name = React.useId();
  const label = key => t(`progression.${key}`, fr.progression[key]);
  const muted = useColorModeValue("gray.600", "gray.300");
  const rail = useColorModeValue("gray.100", "whiteAlpha.200");
  const active = useColorModeValue("gray.900", "gray.100");
  const contrast = useColorModeValue("white", "gray.900");
  return (
    <Box minW={0} maxW="full" onKeyDown={event => event.stopPropagation()}>
      {!compact && <Text mb={1} fontSize="sm" fontWeight="semibold">{label("mode")}</Text>}
      <Box role="radiogroup" aria-label={label("mode")} display="inline-flex"
        position="relative" maxW="full" verticalAlign="middle" px="3px"
        _before={{ content: '""', position: "absolute", inset: "5px 0", borderRadius: "full", bg: rail }}>
        {modes.map(mode => (
          <Box as="label" key={mode} position="relative" display="flex" minW="44px" minH="44px"
            py="8px" title={label(`${mode}Hint`)} cursor={disabled ? "wait" : "pointer"}
            sx={{ "input:focus-visible + span": { outline: "2px solid", outlineColor: "blue.400", outlineOffset: "2px" } }}>
            <input type="radio" name={name} value={mode} checked={value === mode}
              aria-disabled={disabled} aria-describedby={`${name}-${mode}`}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "inherit" }}
              onChange={() => { if (!disabled && value !== mode) onChange(mode); }} />
            <Box as="span" display="flex" alignItems="center" justifyContent="center" px={{ base: 2, sm: 2.5 }}
              w="full" minW={0} textAlign="center" overflowWrap="anywhere" lineHeight="short"
              fontSize="xs" fontWeight="semibold" borderRadius="full"
              bg={value === mode ? active : "transparent"} color={value === mode ? contrast : muted}>
              {label(mode)}
            </Box>
            <span hidden id={`${name}-${mode}`}>{label(`${mode}Hint`)}</span>
          </Box>
        ))}
      </Box>
      {!compact && <Text mt={1} fontSize="sm" color={muted}>{label(`${value}Hint`)}</Text>}
    </Box>
  );
}
