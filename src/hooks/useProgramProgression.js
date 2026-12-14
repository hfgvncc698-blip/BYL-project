import React from "react";
import { useToast } from "@chakra-ui/react";
import { useTranslation } from "react-i18next";
import { runTransaction } from "firebase/firestore";
import { invalidateCoachProgram } from "../utils/coachPageSource";
import { useAuth } from "../AuthContext";
import { assertProgramSize } from "../utils/safeProgramWrite";
import { canManageProgression, isCoachAssignedProgramme, progressionFlags, readProgressionMode } from "../utils/progressionMode";

export function useProgramProgression({ program, programRef, assignedClientId, coachUid }) {
  const { t } = useTranslation("common");
  const busy = React.useRef(false);
  const { user, effectiveRole } = useAuth();
  const toast = useToast();
  const [savingAutoFollow, setSavingAutoFollow] = React.useState(false);
  const canChooseMode = (data) => canManageProgression(user, effectiveRole) &&
    (!assignedClientId || isCoachAssignedProgramme(data, coachUid));
  const mode = readProgressionMode(program);
  const autoFollow = mode === "auto";

  const saveProgression = async (choice) => {
    if (!programRef || !program || busy.current) return;
    const choosingMode = typeof choice === "string";
    if (choosingMode && (!canChooseMode(program) || !["manual", "assisted", "auto"].includes(choice))) return;
    if (!choosingMode && typeof choice !== "boolean") return;
    busy.current = true;
    const enabled = choosingMode ? choice === "auto" : choice;
    setSavingAutoFollow(true);
    try {
      // Merge with the latest document and retain the programme size guard.
      // A client toggle never writes the coach's progressionMode.
      await runTransaction(programRef.firestore, async (transaction) => {
        const snapshot = await transaction.get(programRef);
        if (!snapshot.exists()) throw new Error("Missing programme");
        const current = snapshot.data();
        if (choosingMode && !canChooseMode(current)) throw new Error("Not a coach assignment");
        const patch = progressionFlags(enabled, current.options);
        if (choosingMode) patch.options.progressionMode = choice;
        assertProgramSize({ ...current, ...patch }, programRef.path);
        transaction.update(programRef, {
          auto_suivi: enabled,
          autoProgressionEnabled: enabled,
          "options.auto_suivi": enabled,
          ...(choosingMode ? { "options.progressionMode": choice } : {}),
        });
      });
      if (assignedClientId) invalidateCoachProgram(assignedClientId, programRef.id, user?.uid);
      toast({ status: "success", title: t("progression.saved", "Préférence enregistrée") });
    } catch {
      toast({ status: "error", title: t("settings.toasts.update_error", "Erreur de mise à jour.") });
    } finally {
      busy.current = false;
      setSavingAutoFollow(false);
    }
  };

  return { coachMode: canChooseMode(program) ? mode : null, autoFollow, savingAutoFollow, saveProgression };
}
