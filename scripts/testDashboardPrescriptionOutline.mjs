import assert from 'node:assert/strict';
import {dashboardPrescriptionSummary,dashboardSessionSummary} from '../src/utils/dashboardPrescriptionSummary.js';
import {applySportProgressionToSession} from '../src/utils/trainingEngine.js';
import {dashboardAdjustmentPatch} from '../src/utils/dashboardPrescriptionWrite.js';
const decision={shouldAdapt:true,direction:-1,intensity:'light'};
const exercises=[{nom:'Charge',charge:42},{name:'Reps',reps:12},{title:'Time',duree:'1:00'},{label:'Distance',distance:100},{name:'Rest',repos:90}].map((e,i)=>({...e,id:String(i),image:'X'.repeat(20000),unknownLegacy:{preserve:true},translations:{fr:'Exercice'}}));
for(const key of ['exercises','exercices','corps','echauffement','retourCalme']){
 const session={name:'Synthetic session',[key]:exercises,unknownSession:{keep:true}};
 const projected=dashboardSessionSummary(session);
 const original=applySportProgressionToSession(session,decision),summary=applySportProgressionToSession(projected,decision);
 assert.deepEqual(summary.changedDetails,original.changedDetails);
 assert.deepEqual(summary.changedFields,original.changedFields);
 assert.equal(summary.changedCount,original.changedCount);
 if(original.changedCount){
  const patch=dashboardAdjustmentPatch({sessions:[session]}, {sessionKey:'sessions',index:0,expected:projected,decision,audit:{id:'fixture'}});
  assert.deepEqual(patch.sessions[0],original.session);
  assert.equal(patch.sessions[0][key][0].image,exercises[0].image);
  assert.deepEqual(patch.sessions[0].unknownSession,{keep:true});
  assert.throws(()=>dashboardAdjustmentPatch({sessions:[{...session,name:'Changed'}]},{sessionKey:'sessions',index:0,expected:projected,decision,audit:{}}),{code:'dashboard-program-changed'});
 }
}
const program={sessions:[{name:'One',corps:exercises}],seances:{legacy:{title:'Old',exercises}},description:'Unused',activeWeeks:4};
const outline=dashboardPrescriptionSummary(program);
assert.equal(outline.sessions.length,1);assert.equal(outline.seances.legacy.title,'Old');
assert.equal(outline.activeWeeks,4);assert(outline.__dashboardOutline);
assert(JSON.stringify(outline).length<JSON.stringify(program).length/20);
console.log('PASS outline size, section formats, exact Copilot decisions, canonical mutation preserves unknown/media fields, stale review rejected.');

const seriesDecision = {
  ...decision, fieldPriority: ['series'], progressionStrategy: 'linear', autoEnabled: true,
};
const seriesExercise = {name: 'Fixture', series: 3, optionsOrder: ['Séries']};
for (const flag of ['linkNext','chainNext','linkedNext','linkWithNext','link','suivantLie','chain']) {
  const full = {exercises: [{...seriesExercise, [flag]: {privateData: 'omitted'}}, seriesExercise]};
  const summary = dashboardSessionSummary(full);
  assert.equal(summary.exercises[0][flag], true);
  assert.deepEqual(dashboardSessionSummary(summary), summary);
  assert.equal(applySportProgressionToSession(summary, seriesDecision).changedCount, 0);
}
for (const flags of [
  ...['seriesDiff','series_differentes','seriesDifferentes','seriesDifferent','perSet'].map(key => ({[key]: true})),
  {seriesDiffSource:'builder'}, {_playerValidatedSync:{configuredSeriesDiff:true, privateData:'omitted'}},
  {seriesDetails:[{}]}, {series_sets:[{}]}, {sets:[{}]},
]) {
  const summary = dashboardSessionSummary({exercises: [{...seriesExercise,...flags}]});
  assert.equal(JSON.stringify(summary).includes('privateData'), false);
  assert.equal(applySportProgressionToSession(summary,seriesDecision).changedCount, 0);
}

const full = {sessions: [{exercises:[seriesExercise]}], auto_suivi:true, progressionStrategy:'linear'};
const expected = dashboardSessionSummary(full.sessions[0]);
const preview = applySportProgressionToSession(expected, seriesDecision);
assert.equal(preview.changedCount, 1);
const audit = {alertId:'partial__fixture', changedDetails:preview.changedDetails};
const request = {sessionKey:'sessions', index:0, expected, decision:seriesDecision, audit};
const saved = dashboardAdjustmentPatch(full, request);
assert.deepEqual(saved.sessions[0], preview.session);
assert.equal(saved.sessions[0].exercises[0].series, 2);
assert.equal(full.sessions[0].exercises[0].series, 3);
const reject = (program, options = request) =>
  assert.throws(() => dashboardAdjustmentPatch(program, options), {code:'dashboard-program-changed'});
reject({...full, auto_suivi:false});
reject({...full, progressionStrategy:'secure'});
reject({...full, lastCopilotAdjustment:audit});
reject({...full, sessions:[{exercises:[{...seriesExercise, chain:true}]}]});
reject(full, {...request, audit:{...audit,alertId:'feedback__fixture'}});
reject(full, {...request, audit:{...audit,alertId:null}});
reject(full, {...request, decision:undefined});
reject(full, {...request, audit:{...audit,changedDetails:[]}});
for (const incorrect of [{before:5},{after:4},{field:'repetitions'},{exerciseIndex:1},{exerciseName:'Other'}]) {
  reject(full, {...request, audit:{...audit,changedDetails:[{...audit.changedDetails[0],...incorrect}]}});
}
const manual = { ...full, auto_suivi:false, sessions:[{exercises:[{charge:60}]}] };
const increase = {...seriesDecision, autoEnabled:false, direction:1, fieldPriority:['charge']};
const unnamed = dashboardSessionSummary(manual.sessions[0]);
const reviewed = applySportProgressionToSession(unnamed, increase);
assert.equal(reviewed.changedDetails[0].exerciseName, 'Exercice');
const manualRequest = {
  ...request, decision:increase, expected:unnamed,
  audit:{alertId:'feedback__fixture', changedDetails:reviewed.changedDetails},
};
assert.deepEqual(dashboardAdjustmentPatch(manual,manualRequest).sessions[0],reviewed.session);
reject(manual,{...manualRequest,audit:{...manualRequest.audit,alertId:'partial__fixture'}});
console.log('PASS series restrictions, programme strategy, auto state, duplicate alert and reviewed values');
