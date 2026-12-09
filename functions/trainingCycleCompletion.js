// Server-side transition: independent of the screen, device and lifecycle emails.
function isValidated(record = {}) {
  const status = String(record.status || '').trim().toLowerCase();
  if (record.isPartial || ['en_cours', 'in_progress', 'partial'].includes(status)) return false;
  return ['validée', 'validee', 'terminée', 'terminee', 'done', 'completed'].includes(status)
    || record.validated === true || record.isValidated === true
    || Boolean(record.completedAt || record.validatedAt || record.dateEffectuee || record.finishedAt || record.playedAt);
}

const time = value => {
  const result = typeof value === 'number' ? value : value?.toMillis?.() ?? (value?.seconds != null ? value.seconds * 1000 : Date.parse(value));
  return Number.isFinite(result) && result > 0 ? result : 0;
};
function isStarted(record = {}) {
  if (isValidated(record)) return true;
  const partial = record.isPartial === true || ['en_cours', 'in_progress', 'partial'].includes(String(record.status || '').toLowerCase());
  if (!partial || !time(record.startedAt)) return false;
  const resume = record.resumeState;
  if (!resume) return true;
  return time(resume.sessionElapsed?.startedAt) > 0 || ['effort', 'rest'].includes(resume.phase) ||
    ['effort', 'rest'].includes(resume.pausedPhase) || (resume.performedSets || []).length > 0;
}
const activity = records => Math.max(0, ...records.filter(isStarted).map(record => isValidated(record)
  ? time(record.completedAt || record.validatedAt || record.dateEffectuee || record.finishedAt || record.playedAt || record.startedAt || record.createdAt)
  : time(record.startedAt)));

async function advanceCompletedTrainingCycle(db, clientId, programmeId, countPlanned, now = () => new Date().toISOString()) {
  const clientRef = db.doc(`clients/${clientId}`);
  return db.runTransaction(async transaction => {
    const clientSnap = await transaction.get(clientRef);
    if (!clientSnap.exists) return false;
    const client = clientSnap.data();
    if (client.sportFollowView === 'programs') return false;
    const plan = client.trainingPlan;
    if (!Array.isArray(plan?.cycles)) return false;
    const first = plan.cycles.findIndex(c => !c.closedAt);
    const index = plan.cycles.findIndex(c => !c.closedAt && c.programId === programmeId);
    if (first < 0 || index < first) return false;
    const programRef = clientRef.collection('programmes').doc(programmeId);
    const programSnap = await transaction.get(programRef);
    if (!programSnap.exists) return false;
    const program = programSnap.data();
    if (program.excludeFromCyclePlanning || program.status === 'draft') return false;
    const history = await transaction.get(programRef.collection('sessionsEffectuees'));
    const records = history.docs.map(row => row.data());
    const total = countPlanned(program);
    const completed = Number.isFinite(total) && total > 0 && records.filter(isValidated).length >= total;
    const targetActivity = activity(records);
    if (index === first && !completed) return false;
    if (index > first && !targetActivity) return false;
    const closureDates = new Map();
    // Only the explicit later cycle can supersede an incomplete current one.
    // Compare real activity so replaying an old checkpoint never moves backwards.
    for (let position = first; position < index; position++) {
      const cycle = plan.cycles[position];
      if (cycle.closedAt) continue;
      let previousActivity = 0;
      if (cycle.programId) {
        const previous = await transaction.get(clientRef.collection('programmes').doc(cycle.programId).collection('sessionsEffectuees'));
        previousActivity = activity(previous.docs.map(row => row.data()));
      }
      if (previousActivity > targetActivity) return false;
      closureDates.set(position, new Date(previousActivity || targetActivity).toISOString());
    }
    if (completed) closureDates.set(index, targetActivity ? new Date(targetActivity).toISOString() : now());
    const successor = completed ? plan.cycles.slice(index + 1).find(c => !c.closedAt) : plan.cycles[index];
    let currentProgramme = null;
    if (successor?.programId) {
      const next = await transaction.get(clientRef.collection('programmes').doc(successor.programId));
      if (next.exists && next.data().status !== 'draft' && !next.data().excludeFromCyclePlanning) currentProgramme = successor.programId;
    }
    const updatedAt = now();
    transaction.update(clientRef, {
      currentProgramme,
      trainingPlan: { ...plan, revision: (plan.revision || 0) + 1, updatedAt,
        cycles: plan.cycles.map((cycle, i) => closureDates.has(i)
          ? { ...cycle, closedAt: closureDates.get(i), completedAutomatically: true } : cycle) },
    });
    if (client.subscriptionCycle?.enabled === true) {
      transaction.set(db.collection('subscription_cycle_jobs').doc(clientId), {
        status:'pending',leaseUntil:0,updatedAt,
      }, {merge:true});
    }
    return true;
  });
}

module.exports = { advanceCompletedTrainingCycle, isValidated, isStarted };
