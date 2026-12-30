import { Box, Button, Text } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";

export default function MobileWeekCaption({ current, start, end, muted, onToday }) {
  const { t, i18n } = useTranslation();
  const format = date => date.toLocaleDateString(i18n.language || "fr", { day: "2-digit", month: "short" });
  const range = (
    <Text as="span" display="block" fontSize="sm" fontWeight="600">
      {format(start)} – {format(end)}
    </Text>
  );

  return (
    <Box minW={0} textAlign="center" aria-live="polite">
      {current ? (
        <>
          <Text fontSize="xs" color={muted} fontWeight="600" textTransform="uppercase">
            {t("calendar.this_week")}
          </Text>
          {range}
        </>
      ) : (
        <Button
          variant="ghost" size="sm" minH="44px" h="auto" maxW="full" px={1} py={1}
          whiteSpace="normal" flexDirection="column" onClick={onToday}
          aria-label={t("calendar.today")}
        >
          <Text as="span" fontSize="xs" textDecoration="underline" textUnderlineOffset="2px">
            {t("calendar.today")}
          </Text>
          {range}
        </Button>
      )}
    </Box>
  );
}
