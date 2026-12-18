import { apiFetch } from "../utils/api";
import { useEffect, useMemo, useState } from "react";
import { Box, Button, Flex, Heading, Text } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import ClientNutritionSharedSection from "../components/ClientNutritionSharedSection.jsx";
import AppLoading from "../components/ui/AppLoading.jsx";
import { AppSectionHeader, AppSurface } from "../components/ui/AppPrimitives";
import PageBackButton from "../components/ui/PageBackButton";
import { resolveClientSnapshotForUser } from "../utils/clientResolver";
import { useAppTheme } from "../styles/appTheme";
import { useNutritionTheme } from "../styles/nutritionTheme";

export default function ClientNutritionJournalPage() {
  const { t } = useTranslation("common");
  const { user } = useAuth();
  // Profile refreshes must not unmount a journal being edited. Resolve again
  // only when the account/dossier identity actually changes.
  const journalUser = useMemo(() => user?.uid ? {
    uid: user.uid, email: user.email, linkedClientId: user.linkedClientId, role: user.role,
  } : null, [user?.uid, user?.email, user?.linkedClientId, user?.role]);
  const location = useLocation();
  const theme = useNutritionTheme();
  const pageBg = useAppTheme().pageBg;
  const [clientId, setClientId] = useState(null);
  const [clientIds, setClientIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const journalLink = new URLSearchParams(location.search);
  const initialJournalDateKey = journalLink.get("date") || "";
  const focusCoachFeedback = journalLink.get("focus") === "coach-feedback" || location.hash === "#coach-feedback";

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    (async () => {
      if (!journalUser) {
        if (active) setLoading(false);
        return;
      }
      try {
        const snapshot = await resolveClientSnapshotForUser(journalUser, { logPrefix: "ClientNutritionJournalPage" });
        const { followups = [] } = await apiFetch("/clubs/my-followups");
        const hidden = new Set(followups.filter((row) => row.hidden).map((row) => row.id));
        if (active) setClientIds([...new Set([snapshot?.id, ...followups.map((row) => row.id)])].filter((id) => id && !hidden.has(id)));
        if (active) setClientId(snapshot?.exists?.() ? snapshot.id : null);
      } catch {
        if (active) setLoadError(true);
        if (active) setClientId(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [journalUser, loadAttempt]);

  if (loading) return <AppLoading label={t("clientNutritionJournal.pageLoading")} />;

  if (loadError) return (
    <Box p={5} role="alert">
      <Text>{t("clientNutrition.loadError", "Impossible de charger les bilans partagés. Réessaie dans un instant.")}</Text>
      <Button mt={3} onClick={() => setLoadAttempt((attempt) => attempt + 1)}>{t("common.retry", "Réessayer")}</Button>
    </Box>
  );

  return (
    <Box data-tour-page="client-nutrition-journal" minH="100vh" bg={pageBg} color={theme.textColor} p={{ base: 3, md: 6 }}>
      <Box maxW="5xl" mx="auto">
        <AppSurface className="byl-rise" p={{ base: 4, md: 5 }} mb={{ base: 3, md: 5 }}>
          <Flex align="flex-start" gap={3}>
            <PageBackButton fallbackTo="/nutrition" />
            <AppSectionHeader
              flex="1"
              title={t("clientNutritionJournal.pageTitle")}
              subtitle={t("clientNutritionJournal.pageSubtitle")}
              headingAs="h1"
            />
          </Flex>
        </AppSurface>

        {clientId ? (
          <ClientNutritionSharedSection
            clientId={clientId}
            clientIds={clientIds}
            variant="journal"
            initialJournalDateKey={initialJournalDateKey}
            focusCoachFeedback={focusCoachFeedback}
          />
        ) : (
          <AppSurface p={5}>
            <Heading size="sm">{t("clientNutritionJournal.noLinkedTitle")}</Heading>
            <Text color={theme.mutedText} mt={2}>{t("clientNutrition.noLinkedBody", "Ton compte n’est pas encore relié à une fiche client nutrition.")}</Text>
          </AppSurface>
        )}
      </Box>
    </Box>
  );
}
