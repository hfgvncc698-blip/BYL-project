import { refreshSpaces, subscribeSpaceDetails } from "../hooks/useCoachSpaces";
import React, { useEffect, useRef, useState } from "react";
import { Badge, Box, Button, Flex, Heading, Stack, Text } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "../firebaseConfig";
import { useAuth } from "../AuthContext";
import { AppSurface } from "../components/ui/AppPrimitives";
import AppLoading from "../components/ui/AppLoading";
import ClubDeparture from "../components/dashboard/ClubDeparture";
import { identityRequest, openSpace } from "../utils/coachIdentity";

function message(error) {
  const code = error.data?.error || error.message;
  if (code === "club-pro-limit-reached") return "limit";
  if (code === "invitation-unavailable") return "expired";
  if (code === "email-verification-required") return "verify";
  if (code === "reconnect" || error.status === 401) return "reconnect";
  return "failed";
}

export default function CoachSpaces() {
  const { isAdmin } = useAuth();
  const { t } = useTranslation("common");
  // An admin viewing the coach UI has no personal coach identity to query.
  if (!isAdmin) return <PersonalSpaces />;
  return (
    <Box maxW="680px" mx="auto" p={{ base: 3, md: 6 }}>
      <AppSurface p={{ base: 4, md: 6 }}>
        <Stack spacing={4}>
          <Heading size="lg">{t("coachSpaces.title")}</Heading>
          <Badge alignSelf="start" borderRadius="full" px={3} py={1}>{t("coachSpaces.preview")}</Badge>
          <Text>{t("coachSpaces.previewHint")}</Text>
          <Text>{t("coachSpaces.separate")}</Text>
          <Button as="a" variant="outline" href="/coach-dashboard">{t("common.back")}</Button>
        </Stack>
      </AppSurface>
    </Box>
  );
}

function PersonalSpaces() {
  const { user, logout, hasCoachAccess } = useAuth();
  const { t } = useTranslation("common");
  const label = key => t("coachSpaces." + key);
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const pending = useRef(false);

  useEffect(() => subscribeSpaceDetails(user.uid, setData, error => {
    setNotice(message(error));
  }), [user.uid]);

  async function run(key, action) {
    if (pending.current) return;
    pending.current = true;
    setBusy(key);
    setNotice("");
    try {
      const result = await action();
      if (result === "switching") return;
      setNotice(result || "");
      if (result !== "sent") await refreshSpaces(user.uid, true);
    } catch (error) {
      setNotice(message(error));
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  function respond(id, decision) {
    return run(id + decision, async () => {
      await identityRequest('/coach-invitations/' + encodeURIComponent(id) + '/decision', { decision });
      return decision === "accept" ? "accepted" : "declined";
    });
  }

  const disabled = Boolean(busy);
  const verify = !user.isCoachSpace && !auth.currentUser?.emailVerified;
  const name = space => space.clubId ? space.clubName || t("nav.club_dashboard") : label("independent");
  const button = key => ({ isDisabled: disabled, isLoading: busy === key, whiteSpace: "normal", minH: "44px", h: "auto", py: 2 });
  return (
    <Box maxW="680px" mx="auto" p={{ base: 3, md: 6 }} overflowWrap="anywhere">
      <AppSurface p={{ base: 4, md: 6 }}>
        <Stack spacing={4}>
          <Heading size="lg">{label("title")}</Heading>
          <Text>{label("separate")}</Text>
          {!data && !notice && <AppLoading minH="120px" withPanel={false} />}
          {notice && <Text role="status" fontWeight="600">{label(notice)}</Text>}
          {notice === "reconnect" && <Button onClick={() => logout()}>{t("nav.logout")}</Button>}
          {["failed", "expired", "limit"].includes(notice) &&
            <Button {...button("retry")} onClick={() => run("retry", async () => {})}>{label("retry")}</Button>}
          {verify && notice !== "sent" && <>
            {notice !== "verify" && <Text>{label("verify")}</Text>}
            <Button {...button("verify")} onClick={() => run("verify", async () => {
              await sendEmailVerification(auth.currentUser);
              return "sent";
            })}>{label("send")}</Button>
          </>}
          {data?.spaces.map(space => (
            <Flex key={space.uid} align="center" justify="space-between" gap={3} wrap="wrap" borderTopWidth="1px" pt={4}>
              <Box flex="1 1 190px">
                <Text fontWeight="700">{name(space)}</Text>
                {space.clubId && space.proType && <Text fontSize="sm">{label(space.proType)}</Text>}
              </Box>
              {space.status !== "active" ? <Text>{label("unavailable")}</Text> :
                space.uid === user.uid ? <Badge colorScheme="green" borderRadius="full" px={3} py={1}>{label("current")}</Badge> :
                  <Button {...button(space.uid)} aria-label={label("open") + " " + name(space)}
                    onClick={() => run(space.uid, async () => { await openSpace(space); return "switching"; })}>{label("open")}</Button>}
            </Flex>
          ))}
          {data && !data.spaces.some(space => space.uid === user.uid) && <Text>{label("unavailable")}</Text>}
          {data?.invitations.length > 0 && <Heading size="md">{label("invitations")}</Heading>}
          {data?.invitations.map(invite => (
            <Box key={invite.id} borderWidth="1px" borderRadius="xl" p={4}>
              <Text fontWeight="700">{name(invite)}</Text>
              <Text fontSize="sm">{label(invite.proType)}</Text>
              <Flex mt={3} wrap="wrap" gap={2}>
                <Button {...button(invite.id + "accept")} isDisabled={disabled || verify}
                  onClick={() => respond(invite.id, "accept")}>{label("accept")}</Button>
                <Button {...button(invite.id + "decline")} isDisabled={disabled || verify} variant="outline"
                  onClick={() => respond(invite.id, "decline")}>{label("decline")}</Button>
              </Flex>
            </Box>
          ))}
          {data && data.spaces.some(space => space.primary && space.clubId) && !data.spaces.some(space => !space.clubId) && <>
            <Text fontSize="sm">{label("subscription")}</Text>
            <Button {...button("create")} isDisabled={disabled || verify} variant="outline"
              onClick={() => run("create", async () => { await identityRequest("/coach-spaces/independent", {}); })}>
              {label("create")}
            </Button>
          </>}
          {data && user.accountType === "club_member" && hasCoachAccess &&
            (data.linked ? <Text fontSize="sm">{label("linked")}</Text> : <ClubDeparture />)}
          {(hasCoachAccess || user.accountType !== "club_member") &&
            <Button as="a" variant="ghost" href={hasCoachAccess ? "/coach-dashboard" : "/plans/professionnel"}>{t("common.back")}</Button>}
        </Stack>
      </AppSurface>
    </Box>
  );
}
