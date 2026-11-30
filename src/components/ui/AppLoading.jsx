import { Flex, Spinner, Text, VStack, usePrefersReducedMotion } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";

export default function AppLoading({ label, minH = "calc(100dvh - 72px)", withPanel = true, size = "lg" }) {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  const message = label === undefined ? t("common.loading", "Chargement…") : label;
  return (
    <Flex minH={minH} align="center" justify="center" px={4} role="status" aria-live="polite" aria-atomic="true">
      <VStack spacing={4} px={withPanel ? 8 : 0} py={withPanel ? 7 : 0}
        bg={withPanel ? "surfaceStrong" : "transparent"} border={withPanel ? "1px solid" : "0"}
        borderColor="borderSubtle" borderRadius="card" boxShadow={withPanel ? "soft" : "none"}
        maxW="100%" minW={withPanel ? { base: "min(80vw, 320px)", md: "340px" } : "auto"}>
        <Spinner aria-hidden="true" label="" size={size} thickness="3px" speed="0.75s" color="focusRing"
          sx={reducedMotion ? { animation: "none" } : undefined} />
        {message ? <Text color="textMuted" fontWeight="600" textAlign="center">{message}</Text> : null}
      </VStack>
    </Flex>
  );
}
