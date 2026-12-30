import React, { useEffect, useRef, useState } from "react";
import {
  Button, Input, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter,
  ModalHeader, ModalOverlay, Stack, Text, useToast,
} from "@chakra-ui/react";
import { doc, updateDoc } from "firebase/firestore";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../AuthContext";
import { db } from "../../firebaseConfig";
import { resolveVerifiedClient } from "../../utils/clientResolver";
import { assertPrivateTicket, privateTicket } from "../../utils/privateSession";

export default function ClientCalendarDialog({ clientId, onClose }) {
  const { user } = useAuth();
  const { t } = useTranslation("common");
  const toast = useToast();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function copy(link) {
    try {
      await navigator.clipboard.writeText(link);
      toast({ status: "success", title: t("dashboard.toasts.calendar_link_copied_title") });
    } catch {
      toast({ status: "info", title: t("auto.Clientdashboard.copiez_le_lien_manuellement_depuis_la_fenetre") });
    }
  }

  async function generate() {
    if (!user?.uid || busy) return;
    const ticket = privateTicket();
    setBusy(true);
    try {
      // Settings has no loaded dossier. Resolve it only on an explicit request.
      const id = clientId || (await resolveVerifiedClient(user, "ClientCalendar"))?.id;
      if (!id) throw new Error("Missing client");
      const { getFunctions, httpsCallable } = await import("firebase/functions");
      assertPrivateTicket(ticket);
      if (!mounted.current) return;
      const ensure = httpsCallable(getFunctions(undefined, "europe-west1"), "ensureCalendarSubscription");
      const { data } = await ensure({
        clientId: id,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris",
      });
      assertPrivateTicket(ticket);
      if (!mounted.current) return;
      const link = typeof data?.url === "string" ? data.url.trim() : "";
      if (!link || data.enabled === false || data.ok === false) throw new Error("Unavailable calendar");

      // Only remember issuance. The private subscription URL stays in this dialog.
      if (user.settings?.calendarLinkReady !== true) {
        updateDoc(doc(db, "users", user.uid), { "settings.calendarLinkReady": true })
          .catch(() => {
            if (mounted.current) toast({ status: "warning", title: t("settings.email.save_error_title") });
          });
      }
      setUrl(link);
      await copy(link);
    } catch {
      if (mounted.current) toast({ status: "error", title: t("dashboard.toasts.calendar_link_generate_error_desc") });
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} isCentered scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent mx={3}>
        <ModalHeader pe={12}>{t("auto.Clientdashboard.calendrier_personnel")}</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <Stack spacing={3}>
            <Text>{t("dashboard.calendar_link_modal.description")}</Text>
            {url && (
              <Input readOnly value={url} onFocus={event => event.target.select()}
                aria-label={t("dashboard.calendar_link_modal.subscription_link_label")} />
            )}
            <Text fontSize="sm">{t("dashboard.calendar_link_modal.help_ios")}</Text>
            <Text fontSize="sm">{t("dashboard.calendar_link_modal.help_google")}</Text>
          </Stack>
        </ModalBody>
        <ModalFooter gap={2} flexWrap="wrap">
          <Button variant="ghost" onClick={onClose}>{t("actions.close")}</Button>
          <Button whiteSpace="normal" maxW="full" h="auto" minH="44px" py={2} isLoading={busy} onClick={url ? () => copy(url) : generate}>
            {url ? t("common.copy") : t("dashboard.calendar_link_modal.generate_copy")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
