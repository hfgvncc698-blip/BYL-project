import React from "react";
import { Badge, Box, Button, Heading, HStack, Icon, IconButton, Select, Tooltip, useColorModeValue } from "@chakra-ui/react";
import { DownloadIcon, EditIcon } from "@chakra-ui/icons";
import { MdAutoAwesome } from "react-icons/md";
import { useTranslation } from "react-i18next";
import { useProgramProgression } from "../hooks/useProgramProgression";
import ProgressionModeSelect from "./ProgressionModeSelect";
import PageBackButton from "./ui/PageBackButton";

export default function ProgramTopBar({
  programmeName,
  pdfLanguages,
  mb,
  onBack,
  onEdit,
  onPlay,
  onPdf,
  pdfGenerating = false,
  canEdit,
  pdfLang,
  setPdfLang,
  program,
  programRef,
  assignedClientId,
  coachUid,
}) {
  const { t } = useTranslation("common");
  const { coachMode, autoFollow, savingAutoFollow, saveProgression } = useProgramProgression({
    program, programRef, assignedClientId, coachUid,
  });

  const iconButtonBg = useColorModeValue("white", "#1f2937");
  const iconButtonBorder = useColorModeValue("#e2e8f0", "#334155");
  const iconButtonHoverBg = useColorModeValue("gray.100", "#273449");
  const iconButtonColor = useColorModeValue("gray.700", "white");
  const autoFollowBg = useColorModeValue("purple.600", "purple.400");
  const autoFollowHoverBg = useColorModeValue("purple.700", "purple.500");
  const autoFollowInactiveColor = useColorModeValue("gray.800", "gray.100");
  const autoFollowInactiveBorder = useColorModeValue("1px solid #e3e7ef", "1px solid #2b3b64");
  const autoFollowInactiveHoverBg = useColorModeValue("gray.100", "#233055");

  const options = Object.keys(pdfLanguages).map((k) => ({
    value: k,
    label: `PDF : ${pdfLanguages[k]?.langName || k.toUpperCase()}`,
  }));

  // Give the actions their full row in WebKit; only the title can shrink.
  return (
    <Box
      display="grid"
      mb={mb}
      gridTemplateColumns={{ base: "minmax(0, 1fr)", lg: "minmax(0, 1fr) max-content" }}
      gap={3}
      alignItems={{ base: "stretch", lg: "center" }}
      minW={0}
    >
      <HStack spacing={3} align={{ base: "flex-start", lg: "center" }} minW={0}>
        <Tooltip label={t("autoPreview.back", "Retour")} shouldWrapChildren>
          <PageBackButton
            label={t("autoPreview.back", "Retour")}
            onClick={onBack}
          />
        </Tooltip>
        <Heading as="h1" fontSize={{ base: "xl", md: "2xl" }} overflowWrap="anywhere" minW={0}>
          {programmeName}
        </Heading>
      </HStack>

      <Box
        display="flex"
        flexWrap={{ base: "wrap", lg: "nowrap" }}
        gap={{ base: 2, md: 3, lg: 2, xl: 3 }}
        alignItems="center"
        justifyContent={{ base: "flex-start", lg: "flex-end" }}
        w={{ base: "full", lg: "auto" }}
      >
        {coachMode ? (
          <ProgressionModeSelect
            compact value={coachMode} onChange={saveProgression}
            disabled={!programRef || savingAutoFollow}
          />
        ) : (
          <Tooltip
            hasArrow
            placement="bottom"
            label={
              autoFollow
                ? t(
                    "autoPreview.autoFollowHintOn",
                    "IA activée : BYL ajuste automatiquement la progression (si disponible) selon tes séances validées."
                  )
                : t(
                    "autoPreview.autoFollowHintOff",
                    "IA désactivée : aucune progression automatique n’est appliquée."
                  )
            }
          >
            <Button
              size="sm"
              minH="44px" h="auto" py={2}
              w="max-content"
              minW="max-content"
              flex="0 0 auto"
              whiteSpace="nowrap"
              gap={{ base: 1.5, md: 2 }}
              aria-pressed={autoFollow}
              justifyContent="center"
              borderRadius="9999px"
              px={{ base: 3, md: 4 }}
              fontWeight={600}
              onClick={() => saveProgression(!autoFollow)}
              isDisabled={!programRef}
              isLoading={!!savingAutoFollow}
              loadingText={t("autoPreview.saving", "Sauvegarde")}
              colorScheme={autoFollow ? "purple" : "gray"}
              variant={autoFollow ? "solid" : "outline"}
              bg={autoFollow ? autoFollowBg : "transparent"}
              color={autoFollow ? "white" : autoFollowInactiveColor}
              border={
                autoFollow ? "1px solid transparent" : autoFollowInactiveBorder
              }
              _hover={{
                bg: autoFollow ? autoFollowHoverBg : autoFollowInactiveHoverBg,
              }}
              transition="background-color .15s ease"
            >
              <Icon as={MdAutoAwesome} aria-hidden="true" flexShrink={0} />
              <Box as="span" flexShrink={0} lineHeight="1">
                <Box as="span" display={{ base: "none", md: "inline" }}>
                  {t("autoPreview.autoFollowShort", "Suivi")} IA
                </Box>
                <Box as="span" display={{ base: "inline", md: "none" }}>IA</Box>
              </Box>
              <Badge
                flexShrink={0}
                borderRadius="full"
                px={2}
                py="2px"
                fontSize={{ base: "0.62rem", md: "0.72rem" }}
                variant={autoFollow ? "solid" : "subtle"}
                colorScheme={autoFollow ? "green" : "gray"}
              >
                <Box as="span" display={{ base: "none", md: "inline" }}>
                  {autoFollow ? t("autoPreview.enabled", "Activé") : t("autoPreview.disabled", "Désactivé")}
                </Box>
                <Box as="span" display={{ base: "inline", md: "none" }}>
                  {autoFollow ? "ON" : "OFF"}
                </Box>
              </Badge>
            </Button>
          </Tooltip>
        )}

        {canEdit && (
          <IconButton
            display={{ base: "inline-flex", md: "none" }}
            icon={<EditIcon />}
            aria-label={t("autoPreview.edit", "Modifier")}
            title={t("autoPreview.edit", "Modifier")}
            onClick={onEdit}
            size="sm"
            boxSize="44px"
            borderRadius="full"
            variant="outline"
          />
        )}

        <HStack spacing={2} flex={{ base: "1 1 220px", md: "0 0 252px", lg: "0 0 216px", xl: "0 0 252px" }} minW={{ base: "220px", lg: 0 }}>
        <Select
          size="sm"
          aria-label={t("clientCreation.language", "Langue")}
          flex="1"
          minW="150px"
          w="full"
          minH="44px" h="auto" py={2} whiteSpace={{ base: "normal", lg: "nowrap" }}
          borderRadius="full"
          value={pdfLang}
          onChange={(e) => setPdfLang(e.target.value)}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>

        <Tooltip label={t("autoPreview.downloadPdf", "Télécharger le PDF")}>
          <IconButton
            icon={<DownloadIcon />}
            aria-label={t("autoPreview.downloadPdf", "Télécharger le PDF")}
            onClick={onPdf}
            isLoading={pdfGenerating}
            isDisabled={pdfGenerating}
            size="sm"
            boxSize="44px"
            borderRadius="full"
            bg={iconButtonBg}
            color={iconButtonColor}
            border="1px solid"
            borderColor={iconButtonBorder}
            _hover={{ bg: iconButtonHoverBg }}
          />
        </Tooltip>

        </HStack>

        <HStack
          w={{ base: "full", md: "auto" }}
          flexWrap={{ base: "wrap", lg: "nowrap" }}
          spacing={2}
          justify={{ base: "center", md: "flex-end" }}
        >
          {canEdit && (
            <Button
              display={{ base: "none", md: "inline-flex" }}
              leftIcon={<EditIcon />}
              variant="outline"
              size="sm"
              minH="44px" h="auto" py={2} whiteSpace={{ base: "normal", lg: "nowrap" }}
              borderRadius="full"
              px={{ base: 4, md: 3 }}
              onClick={onEdit}
            >
              {t("autoPreview.edit", "Modifier")}
            </Button>
          )}

          <Button
            size="sm"
            w={{ base: "full", md: "auto" }}
            minH="44px" h="auto" py={2} whiteSpace={{ base: "normal", lg: "nowrap" }}
            px={{ base: 4, md: 3 }}
            onClick={onPlay}
            borderRadius="full"
            variant="programPrimary"
            fontWeight="600"
            boxShadow="0 7px 18px rgba(15, 23, 42, 0.18)"
            transition="background-color .15s ease"
          >
            {t("autoPreview.start", "Démarrer séance")}
          </Button>
        </HStack>
      </Box>
    </Box>
  );
}
