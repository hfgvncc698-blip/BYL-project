import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {reconcileStartedCycle} from '../src/utils/reconcileStartedCycle.js';
import {cycleTimeline} from '../src/utils/trainingCycles.js';
import {dashboardCycle} from '../src/utils/dashboardCycle.js';
import {clientCycleTimeline} from '../src/utils/clientCycleTimeline.js';
import {getProgramPlannedSessionTotal, getProgramValidatedSessionCount} from '../src/utils/programDuration.js';
import {isCycleSessionStarted} from '../src/utils/cycleActivity.js';
const {advanceCompletedTrainingCycle, isStarted} = createRequire(import.meta.url)('../functions/trainingCycleCompletion.js');

const record = date => ({status:'completed',startedAt:date,completedAt:date});
const programs = [
  {id:'october',activeWeeks:4,sessions:[{},{},{},{}],sessionsEffectuees:[record('2026-10-13'),...Array.from({length:15},()=>record('2026-11-09'))]},
  {id:'november',activeWeeks:4,sessions:[{},{},{},{}],sessionsEffectuees:[record('2026-11-10'),...Array.from({length:15},()=>record('2026-12-08'))]},
  {id:'december',activeWeeks:4,sessions:[{},{},{},{}],sessionsEffectuees:[]},
];
const plan = {revision:2,start:'2026-10-13',cycles:programs.map((p,i)=>({id:`c${i}`,programId:p.id,weeks:4,type:i===1?'hypertrophy':'endurance'}))};
const snapshot = structuredClone({plan,programs});
const result = reconcileStartedCycle(plan,programs);
assert.ok(result.cycles[0].closedAt);
assert.ok(result.cycles[1].closedAt);
assert.equal(result.cycles.find(c=>!c.closedAt).programId,'december');
assert.equal(cycleTimeline(result,programs)[2].start,'2026-12-09');
assert.equal(clientCycleTimeline({trainingPlan:plan},programs).find(c=>c.state==='current').program.id,'december');
assert.equal(dashboardCycle({trainingPlan:plan},programs).program.id,'december');
assert.deepEqual({plan,programs},snapshot);
assert.deepEqual(reconcileStartedCycle(result,programs),result);
const finished = programs.map(p=>({...p,activeWeeks:1,sessions:[{}],sessionsEffectuees:[record('2026-12-09')]}));
assert.equal(dashboardCycle({trainingPlan:plan},finished).state,'finished');

const started = {isPartial:true,status:'en_cours',startedAt:'2026-12-09T10:00:00Z',resumeState:{phase:'effort',sessionElapsed:{startedAt:0}}};
const editing = {...started,resumeState:{phase:'ready',sessionElapsed:{startedAt:0},performanceDrafts:[['weight',30]]}};
for (const [sample,expected] of [[started,true],[editing,false],[{...editing,resumeState:{phase:'ready',sessionElapsed:{startedAt:123}}},true],[{isPartial:true,completedAt:'2026-12-09'},false],[{createdAt:'2026-12-09'},false]]) {
  assert.equal(isCycleSessionStarted(sample),expected);
  assert.equal(isStarted(sample),expected,'server and frontend agree on checkpoint evidence');
}
const incomplete = [{...programs[0],sessionsEffectuees:[record('2026-11-09')]},{...programs[1],sessionsEffectuees:[started]},programs[2]];
const switched = reconcileStartedCycle(plan,incomplete);
assert.equal(switched.cycles.find(c=>!c.closedAt).programId,'november');
assert.equal(getProgramValidatedSessionCount(incomplete[0]),1,'do not invent missing validations');
assert.equal(getProgramValidatedSessionCount(incomplete[1]),0,'started is not completed');
assert.equal(cycleTimeline(switched,incomplete)[1].start,'2026-12-09');
for (const candidate of [
  {...incomplete[1],sessionsEffectuees:[editing],_lastSessionMs:Date.parse('2026-12-10')},
  {...incomplete[1],sessionsEffectuees:[started],_progressSessionsEffectuees:[],_lastSessionMs:Date.parse('2026-12-10')},
  {...incomplete[1],sessionsEffectuees:[]},
  {...incomplete[1],status:'draft'},
  {...incomplete[1],excludeFromCyclePlanning:true},
  {...incomplete[1],sessionsEffectuees:[{...started,startedAt:'2026-10-01'}]},
]) assert.equal(reconcileStartedCycle(plan,[incomplete[0],candidate,programs[2]]),plan);
assert.equal(reconcileStartedCycle(plan,[incomplete[0],{...incomplete[1],sessionsEffectuees:[]},programs[2]]),plan,'elapsed planned dates do not close unfinished cycle');

// Recover completed unlinked legacy programmes in order, never promote a fresh assignment.
const legacy = {start:'2026-10-13',cycles:[plan.cycles[0],{id:'empty',weeks:4,type:'hypertrophy'},{id:'protected',weeks:4,type:'endurance',draftProgramId:'draft'}]};
const legacyPrograms = programs.map((p,i)=>({...p,cycleType:i===1?'hypertrophy':'endurance',assignedAt:['2026-10-13','2026-11-10','2026-12-09'][i]}));
const recovered = reconcileStartedCycle(legacy,legacyPrograms);
assert.equal(recovered.cycles[1].programId,'november');
assert.ok(recovered.cycles[1].closedAt);
assert.equal(recovered.cycles[2].draftProgramId,'draft');
assert.equal(recovered.cycles.some(c=>c.programId==='december'),false,'unstarted unlinked assignment stays separate');

function serverFixture(sourcePrograms, sourcePlan=plan, mode='cycles') {
  const client = {sportFollowView:mode,trainingPlan:structuredClone(sourcePlan)};
  const data = Object.fromEntries(sourcePrograms.map(p=>[`clients/fake/programmes/${p.id}`,p]));
  data['clients/fake']=client;
  let writes=0;
  const ref = path=>({path,collection:key=>ref(`${path}/${key}`),doc:key=>ref(`${path}/${key}`)});
  const db = {doc:ref,runTransaction:fn=>fn({
    get:async target=>target.path.endsWith('/sessionsEffectuees')
      ? {docs:(data[target.path.replace('/sessionsEffectuees','')]?.sessionsEffectuees||[]).map(row=>({data:()=>row}))}
      : {exists:!!data[target.path],data:()=>data[target.path]},
    update:(target,patch)=>{writes++;Object.assign(data[target.path],patch);},
  })};
  return {client,db,writes:()=>writes};
}
const run = (fixture,id)=>advanceCompletedTrainingCycle(fixture.db,'fake',id,getProgramPlannedSessionTotal,()=> '2026-12-09T12:00:00Z');
const f=serverFixture(incomplete);
assert.equal(await run(f,'november'),true);
assert.equal(f.client.currentProgramme,'november');
assert.ok(f.client.trainingPlan.cycles[0].closedAt);
assert.equal(f.client.trainingPlan.cycles[1].closedAt,undefined);
assert.equal(await run(f,'november'),false);
assert.equal(f.writes(),1);
for (const candidate of [{...incomplete[1],sessionsEffectuees:[editing]},{...incomplete[1],status:'draft'},{...incomplete[1],excludeFromCyclePlanning:true},{...incomplete[1],sessionsEffectuees:[{...started,startedAt:'2026-10-01'}]}]) {
  const guarded=serverFixture([incomplete[0],candidate,programs[2]]);
  assert.equal(await run(guarded,'november'),false);
  assert.equal(guarded.writes(),0);
}
assert.equal(await run(serverFixture(incomplete,plan,'programs'),'november'),false);
const chain = serverFixture(programs);
assert.equal(await run(chain,'october'),true);
assert.equal(await run(chain,'november'),true);
assert.equal(chain.client.currentProgramme,'december');
assert.equal(await run(chain,'december'),false);
assert.deepEqual(chain.client.trainingPlan.cycles.map(c=>!!c.closedAt),result.cycles.map(c=>!!c.closedAt));
console.log('Cycle status: dated completed chain, new linked cycle, actual partial start, editing guard, unlinked history, all closed, immutable/idempotent and server parity passed (synthetic data).');
