import { readProgressionMode } from "./progressionMode.js";
import { runTransaction, serverTimestamp } from 'firebase/firestore';
import { dashboardSessionSummary } from './dashboardPrescriptionSummary.js';
import {
  applySportProgressionToSession,
  readAutoProgressionEnabled,
  readProgressionStrategy,
} from './trainingEngine.js';

function programChanged() {
  return Object.assign(new Error('Le programme a changé. Rechargez-le avant de confirmer.'), {code:'dashboard-program-changed'});
}

// Recheck the raw values the coach approved, independently of translated labels.
export function reviewedAdjustment(program, session, decision, details, alertId) {
  if (typeof alertId !== 'string' || !alertId || program.lastCopilotAdjustment?.alertId === alertId ||
      (decision?.mode && decision.mode !== readProgressionMode(program)) ||
      decision?.progressionStrategy !== readProgressionStrategy(program) ||
      decision?.autoEnabled !== readAutoProgressionEnabled(program) ||
      (decision.autoEnabled && !alertId.startsWith('partial__')) ||
      (alertId.startsWith('partial__') && decision.direction !== -1) ||
      !Array.isArray(details) || !details.length) throw programChanged();

  const adjusted = applySportProgressionToSession(session, decision);
  const matches = adjusted.changedDetails.length === details.length &&
    adjusted.changedDetails.every((change, i) =>
      ['exerciseIndex', 'exerciseId', 'exerciseName', 'field', 'before', 'after'].every(key => change[key] === details[i]?.[key])
    );
  if (!matches) throw programChanged();
  return adjusted;
}

export function dashboardAdjustmentPatch(full, {sessionKey,index,expected,decision,audit}) {
  const sessions=full[sessionKey];
  const current=Array.isArray(sessions) ? sessions[index] : null;
  if(!current || JSON.stringify(dashboardSessionSummary(current))!==JSON.stringify(dashboardSessionSummary(expected))) {
    throw programChanged();
  }
  const adjusted = (audit?.alertId || decision?.autoEnabled !== undefined || decision?.progressionStrategy)
    ? reviewedAdjustment(full,current,decision,audit.changedDetails,audit.alertId)
    : applySportProgressionToSession(current,decision);
  if(!adjusted.changedCount)throw new Error('Aucun ajustement applicable');
  const next=[...sessions];next[index]=adjusted.session;
  return {[sessionKey]:next,lastRadarAdjustment:audit,lastCopilotAdjustment:audit};
}
export async function writeDashboardAdjustment(db, ref, options, isCurrent) {
  return runTransaction(db,async tx=>{
    if(!isCurrent())throw new Error('Session terminée');
    const snapshot=await tx.get(ref);
    if(!snapshot.exists())throw new Error('Programme introuvable');
    const patch=dashboardAdjustmentPatch(snapshot.data(),options);
    if(!isCurrent())throw new Error('Session terminée');
    tx.update(ref,{...patch,updatedAt:serverTimestamp()});
    return patch[options.sessionKey];
  });
}
