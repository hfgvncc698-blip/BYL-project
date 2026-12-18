import React from "react";
import { Badge, Button } from "@chakra-ui/react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../AuthContext";
import { useCoachSpaces } from "../hooks/useCoachSpaces";

export function InvitationBadge({ count, corner = false }) {
  const { t } = useTranslation("common");
  if (!count) return null;
  return (
    <Badge className="byl-notify"
      {...(corner && {
        position: "absolute", top: "-7px", insetEnd: "-7px", pointerEvents: "none",
        borderWidth: "2px", borderColor: "white", _dark: { borderColor: "gray.900" },
        px: 1, fontSize: "11px", "aria-hidden": true,
      })}
      aria-label={t("coachSpaces.invitations") + " " + count}
      minW="22px" h="22px" display="inline-flex" alignItems="center" justifyContent="center"
      borderRadius="full" bg="red.600" color="white" flexShrink={0}>
      {count > 9 ? "9+" : count}
    </Badge>
  );
}

export default function CoachSpacesLink({ settings = false, ...props }) {
  const { user } = useAuth();
  const { t } = useTranslation("common");
  const spaces = useCoachSpaces(user);
  if (!spaces?.visible && !(settings && spaces?.canCreate)) return null;
  return (
    <Button as={Link} to="/coach/spaces" variant="outline" gap={2} whiteSpace="normal" h="auto" minH="44px" py={2} {...props}>
      {t(spaces.visible ? "coachSpaces.title" : "coachSpaces.create")}
      <InvitationBadge count={spaces.count} />
    </Button>
  );
}
