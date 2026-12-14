import { hasPlanModule } from "./proPlanAccess.js";
import { readAutoProgressionEnabled } from "./trainingEngine.js";

export function canManageProgression(user, effectiveRole = user?.role) {
  if (user?.role === "admin") return effectiveRole === "admin" || effectiveRole === "coach";
  return user?.role === "coach" && effectiveRole === "coach" && hasPlanModule(user, "sport");
}

// A client's ON overrides the coach's saved preference without replacing it.
// Legacy coach programmes with auto disabled already offered Copilot reviews.
export function readProgressionMode(program) {
  if (readAutoProgressionEnabled(program)) return "auto";
  const preferred = program?.options?.progressionMode;
  return preferred === "manual" || preferred === "auto" ? "manual" : "assisted";
}

export function progressionFlags(enabled, options = {}) {
  return {
    auto_suivi: enabled,
    autoProgressionEnabled: enabled,
    options: { ...options, auto_suivi: enabled },
  };
}

export function isCoachAssignedProgramme(programme, coachUid) {
  if (!programme || typeof programme !== "object") return false;
  const uid = String(coachUid || "");
  const markers = [
    programme.coachId,
    programme.assignedBy,
    programme.createdBy,
    programme.ownerId,
  ].map((value) => String(value || ""));
  const origin = String(programme.origine || programme.origin || programme.source || "").toLowerCase();
  return (
    origin === "coach-assign" ||
    origin === "coach" ||
    markers.some((value) => uid && value === uid)
  );
}
