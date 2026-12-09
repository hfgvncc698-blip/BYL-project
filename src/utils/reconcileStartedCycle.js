import {getProgramPlannedSessionTotal, getProgramValidatedSessionCount, readProgramActiveWeeks} from './programDuration.js';
import {inferCycleType, cycleTimeline} from './trainingCycles.js';
import {cycleActivity, cycleTime} from './cycleActivity.js';

const assigned = program => cycleTime(program?.assignedAt || program?.createdAt || program?._assignedAtMs);
const eligible = program => program && program.status !== 'draft' && !program.excludeFromCyclePlanning;

// Pure projection: completion closes a cycle without waiting for the next one.
// Real activity in a later cycle also supersedes an unfinished predecessor.
// Dates and a new assignment alone never complete an unfinished programme.
export function reconcileStartedCycle(plan, programs = []) {
  let result = plan;
  for (;;) {
    const index = result?.cycles?.findIndex(cycle => !cycle.closedAt) ?? -1;
    if (index < 0) return result;
    const current = programs.find(program => program.id === result.cycles[index].programId);
    const total = eligible(current) && getProgramPlannedSessionTotal(current);
    const finished = total > 0 && getProgramValidatedSessionCount(current) >= total;
    const lastActivity = cycleActivity(current);
    const linked = new Set(result.cycles.map(cycle => cycle.programId).filter(Boolean));
    const later = result.cycles.slice(index + 1).filter(cycle => !cycle.closedAt)
      .map(cycle => programs.find(program => program.id === cycle.programId))
      .filter(program => eligible(program) && cycleActivity(program) > 0 && cycleActivity(program) >= lastActivity)
      .sort((a, b) => cycleActivity(a) - cycleActivity(b))[0];
    // Recover older unlinked assignments in chronological order, including ones
    // already completed, without replacing prepared or explicitly linked cycles.
    const next = current && programs.filter(program => eligible(program) && !linked.has(program.id) &&
      assigned(program) > assigned(current) && cycleActivity(program) > 0 && cycleActivity(program) >= lastActivity &&
      (!later || cycleActivity(program) < cycleActivity(later)))
      .sort((a, b) => cycleActivity(a) - cycleActivity(b) || assigned(a) - assigned(b))[0];
    if (!finished && !later && !next) return result;
    const cycles = result.cycles.map(cycle => ({...cycle}));
    const closedAt = lastActivity || cycleActivity(next || later) ||
      cycleTime(cycleTimeline(result, programs)[index]?.end) || assigned(current) || 1;
    cycles[index].closedAt = new Date(closedAt).toISOString();
    if (next) {
      const type = inferCycleType(next);
      const following = cycles[index + 1];
      if (following && !following.closedAt && !following.programId && !following.draftProgramId && following.type === type) {
        cycles[index + 1] = {...following, programId: next.id, weeks: readProgramActiveWeeks(next)};
      } else {
        cycles.splice(index + 1, 0, {id: `started:${next.id}`, type, programId: next.id, weeks: readProgramActiveWeeks(next), notes: ''});
      }
    }
    result = {...result, cycles};
  }
}
