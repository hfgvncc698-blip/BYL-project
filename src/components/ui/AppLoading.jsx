import { Flex } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";

export function PalmLoading() {
  return <span aria-hidden="true" className="byl-palm" />;
}

export default function AppLoading({ label, compact = false, minH = "calc(100dvh - 72px)" }) {
  const { t } = useTranslation();
  const message = label === undefined ? t("common.loading", "Chargement…") : label;
  return (
    <Flex style={compact ? { "--byl-palm-size": "44px" } : undefined} minH={minH} align="center" justify="center" px={4} role="status"
      aria-label={message} aria-live="polite" aria-atomic="true">
      <PalmLoading />
    </Flex>
  );
}

// Both the route chunk and session restoration show the same launch screen.
export function SessionOpening() {
  const { t } = useTranslation();
  return <div className="byl-session-opening" role="status" aria-label={t("common.loading", "Chargement…")}>
    <PalmLoading />
  </div>;
}
