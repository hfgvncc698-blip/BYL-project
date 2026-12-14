import assert from "node:assert/strict";
import { assistedReviewPatch, buildAssistedPlan } from "../src/utils/assistedProgression.js";
import { dashboardPrescriptionSummary } from "../src/utils/dashboardPrescriptionSummary.js";
import { progressionSummary } from "../src/utils/playerProgressionFeedback.js";
import { buildProgressionDecision } from "../src/utils/trainingEngine.js";
import { latestPlayerAdjustment } from "../src/utils/playerProgressionDelta.js";

const session = {
  id: "session",
  exercises: Array.from({length: 6}, (_, i) => ({
    id: String(i), nom: "Exercice " + i, charge: 60, image: "kept",
  })),
};
const program = {
  sessions: [session], auto_suivi: false, options: {progressionMode: "assisted"},
  progressionStrategy: "linear", lastPlayerSyncCompletionId: "run",
};
const result = buildProgressionDecision(program, {rating:2, energy:"high", pain:false, completionPct:100});
const completion = {
  id: "run", sessionIndex: 0, dateEffectuee: new Date("2026-03-16T10:00:00Z"),
  pourcentageTermine:100, difficultyRating:2, feedback:{progression:progressionSummary(program,result)},
};
const preview = p => buildAssistedPlan(dashboardPrescriptionSummary(p), completion);
const plan = preview(program);
assert.deepEqual(plan.changedDetails.map(d => d.exerciseIndex), [0,1,2,3]);
const now = "2026-03-16T11:00:00Z";
const action = {plan, accept:true, exerciseIndex:1, alertId:"feedback__client__program__run", now};
const commit = (p, options, record = completion) => assistedReviewPatch(p,record,{...action,...options});
const fails = (p, options, record) => assert.throws(() => commit(p,options,record), {code:"dashboard-program-changed"});
const patch = commit(program);
assert.deepEqual(patch.sessions[0].exercises.map(e=>e.charge), [60,61.5,60,60,60,60]);
assert.equal(patch.sessions[0].exercises[1].image, "kept");
assert.equal(program.sessions[0].exercises[1].charge,60);
assert.deepEqual(patch.lastCopilotAdjustment,patch.lastRadarAdjustment);
assert.equal(patch.lastCopilotAdjustment.changedCount,1);
const accepted = {...program,...patch};
fails(accepted);
fails(program,{exerciseIndex:4});
fails(program,{accept:"true"});
fails(program,{plan:{...plan,changedDetails:[]}});
fails({...program,auto_suivi:true});
fails({...program,options:{progressionMode:"manual"}});
fails({...program,progressionStrategy:"secure"});
fails({...program,lastPlayerSyncCompletionId:"newer"});
fails(program,{}, {...completion,id:"other"});
fails(program,{}, {...completion,difficultyRating:5});
fails(program,{}, {...completion,status:"en_cours"});
fails(program,{}, {...completion,exerciseSnapshots:[{exerciseIndex:1,exerciseId:"swapped"}]});
fails(program,{}, {...completion,dateEffectuee:new Date(+completion.dateEffectuee+1000)});
assert.deepEqual(buildAssistedPlan(program,{...completion,dateEffectuee:{seconds:+completion.dateEffectuee/1000}}),plan);
for (const edited of [{charge:55},{id:"other"},{nom:"other"},{_playerValidatedSync:{completionId:"other"}}]) {
  const changed=structuredClone(program);
  Object.assign(changed.sessions[0].exercises[1], edited);
  fails(changed);
}
// Every individual player decision reduces the same Copilot queue until it disappears.
let reviewedInPlayer = program;
for (const index of [2, 1, 3, 0]) {
  const pending = preview(reviewedInPlayer);
  const rest = pending.changedDetails.filter(change => change.exerciseIndex !== index);
  const update = commit(reviewedInPlayer, { plan: pending, exerciseIndex: index, accept: index !== 1 });
  reviewedInPlayer = { ...reviewedInPlayer, ...update };
  const dashboard = preview(reviewedInPlayer);
  assert.deepEqual(dashboard?.changedDetails ?? [], rest);
}
assert.equal(preview(reviewedInPlayer), null);
const remaining = preview(accepted);
assert.deepEqual(remaining.changedDetails.map(d=>d.exerciseIndex), [0,2,3]);
fails(accepted,{plan:remaining,exerciseIndex:1});
const refusal = commit(accepted,{plan:remaining,accept:false,exerciseIndex:0});
assert.deepEqual(Object.keys(refusal),["progressionReviews"]);
const rejected = {...accepted,...refusal};
fails(rejected,{plan:remaining,exerciseIndex:2});
const finish = commit(rejected,{plan:preview(rejected),exerciseIndex:undefined});
assert.deepEqual(finish.sessions[0].exercises.map(e=>e.charge),[60,61.5,61.5,61.5,60,60]);
assert.deepEqual(finish.lastCopilotAdjustment.changedDetails.map(d=>d.exerciseIndex),[1,2,3]);
const final = {...rejected,...finish};
assert.equal(preview(final),null);
assert.equal(latestPlayerAdjustment(final,0,final.sessions[0].exercises,1).after,61.5);
for(const [id,ms,expected] of [["older",-1,false],["same",0,false],["new",1,true]]) {
  assert.equal(Boolean(buildAssistedPlan(final,{...completion,id,dateEffectuee:+completion.dateEffectuee+ms})),expected);
}
const refusedAll = commit(program,{accept:false,exerciseIndex:undefined});
assert.equal(preview({...program,...refusedAll}),null);
const alternate={...program,sessions:undefined,seances:[session]};
assert.equal(commit(alternate,{plan:preview(alternate)}).seances[0].exercises[1].charge,61.5);
console.log("PASS assisted review, frozen scope, stale rejection, mixed approvals, audit deltas and global refusal");

// This integration block runs only inside the local rules emulator.
if (process.env.FIRESTORE_EMULATOR_HOST) {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  assert.match(host, /^(127\.0\.0\.1|localhost):\d+$/);
  const {readFileSync} = await import("node:fs");
  const {initializeTestEnvironment} = await import("@firebase/rules-unit-testing");
  const {doc,getDoc,setDoc} = await import("firebase/firestore");
  const {commitAssistedReview} = await import("../src/utils/assistedProgression.js");
  const [address,port] = host.split(":");
  const env = await initializeTestEnvironment({projectId:"demo-byl-security",firestore:{
    host:address,port:Number(port),rules:readFileSync(new URL("../firestore.rules",import.meta.url),"utf8"),
  }});
  try {
    const path = "clients/review-client/programmes/review-program";
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await setDoc(doc(db,"users/review-coach"), {
        role:"coach", modules:["sport"], subscriptionStatus:"active", clubId:null, emailVerificationRequired:false,
      });
      await setDoc(doc(db,"clients/review-client"), {
        uid:"review-client", coachId:"review-coach", createdBy:"review-coach", coachIds:["review-coach"],
      });
      await setDoc(doc(db,path),program);
      await setDoc(doc(db,path,"sessionsEffectuees",completion.id),completion);
    });
    const db = env.authenticatedContext("review-coach",{email_verified:true}).firestore();
    const programRef = doc(db,path);
    const params = {db,programRef,plan,accept:true,isCurrent:()=>true};
    const results = await Promise.allSettled([1,2].map(exerciseIndex =>
      commitAssistedReview({...params,exerciseIndex})));
    const success = results.filter(entry=>entry.status==="fulfilled");
    assert.equal(success.length,1,results.map(entry=>entry.reason?.message).join(", "));
    assert.equal(results.find(entry=>entry.status==="rejected").reason.code,"dashboard-program-changed");
    const updated = (await getDoc(programRef)).data();
    assert.equal(updated.progressionReviews[0].revision,1);
    assert.deepEqual(updated.sessions,success[0].value.sessions);
    await commitAssistedReview({...params,plan:preview(updated),accept:false});
    const closed = (await getDoc(programRef)).data();
    assert.equal(preview(closed),null);
    assert.deepEqual(closed.sessions,updated.sessions);
    console.log("PASS emulator race, single commit and assisted rejection");
  } finally {
    await env.cleanup();
  }
}
