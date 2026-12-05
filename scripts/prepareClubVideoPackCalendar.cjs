'use strict';
// D12: append calendar history to existing demo packs, never edit balances.
const assert = require('node:assert/strict');
const {guard} = require('./prepareClientVideoDemo.cjs');
const {CLUB, OWNER, digest} = require('./prepareClubVideoDemo.cjs');
const PREFIX = 'video-club-pack-calendar';
const MANIFEST = `clubs/${CLUB}/fixtures/${PREFIX}-v1`;
function buildPlan() {
  const documents = [], add = (path, data) => documents.push({path, data});
  const createdAt = new Date('2026-12-02T08:00:00Z');
  for (let person = 1; person <= 2; person++) {
    const cid = `video-club-offers-client-0${person}`, individual = person === 1;
    for (let i = 0; i < 3; i++) {
      const id = `${PREFIX}-${person}-${i}`, sid = `${id}-session`;
      const start = new Date(`2026-12-${['02','03','07'][i]}T${individual ? '17' : '18'}:00:00Z`);
      const durationMin = individual ? 60 : 45, end = new Date(+start + durationMin * 60000);
      const common = {clubId:CLUB, coachUid:'video-club-coach-01', coachName:'Camille Laurent',
        clientId:individual ? cid : '', clientName:individual ? 'Marion Boucher' : '',
        title:individual ? 'Coaching individuel · Renforcement et mobilité' : 'Circuit renforcement',
        type:individual ? 'sport' : 'group', eventType:individual ? 'sport_session' : 'club_appointment',
        status:i === 0 ? 'validée' : 'à venir', durationMin, createdAt, updatedAt:createdAt};
      add(`clubs/${CLUB}/appointments/${id}`, {...common, startsAt:start, createdBy:OWNER,
        linkedSessionId:individual ? sid : '', ...(individual ? {} : {capacity:10, participantIds:[cid], waitlistIds:[], registrationMode:'club'})});
      if (individual) {
        add(`sessions/${sid}`, {...common, clubAppointmentId:id, clientDocId:cid, coachId:common.coachUid,
          createdBy:common.coachUid, ownerId:common.coachUid, start, end, visibility:'both',
          createdFrom:'club_dashboard', createdByClubOwner:OWNER, dedupeKey:`club_appointment:${id}`});
        add(`clients/${cid}/calendarEvents/${id}`, {...common, start, end, startAt:start, endAt:end,
          status:i === 0 ? 'completed' : 'planned', source:'club_dashboard', clubAppointmentId:id,
          coachId:common.coachUid, sessionId:sid});
      }
    }
  }
  return {documents, fingerprint:digest(documents)};
}
async function apply(db, plan, write = false) {
  guard();
  assert.equal(digest(plan.documents), buildPlan().fingerprint, 'Unexpected fixture');
  return db.runTransaction(async tx => {
    const dependencies = [`clubs/${CLUB}`, `users/${OWNER}`, `clubs/${CLUB}/members/video-club-coach-01`];
    for (let i=1;i<=2;i++) dependencies.push(`clients/video-club-offers-client-0${i}`, `clubs/${CLUB}/privateClients/video-club-offers-client-0${i}/sessionPacks/video-club-offers-plan-0${i}_2026-12-02`);
    const refs = [...dependencies, MANIFEST, ...plan.documents.map(d=>d.path)].map(p=>db.doc(p));
    const snaps = await tx.getAll(...refs);
    assert.equal(snaps[0].data()?.ownerUid, OWNER);
    assert.equal(snaps[1].data()?.accountType, 'club_owner');
    assert.equal(snaps[1].data()?.clubId, CLUB);
    assert.equal(snaps[2].data()?.role, 'pro');
    for(let i=0;i<2;i++) {
      assert.equal(snaps[3+i*2].data()?.clubId, CLUB);
      const pack=snaps[4+i*2].data();
      assert.equal(pack?.quantity,10); assert.equal(pack.type,i?'group':'individual');
      assert.equal(pack.start,'2026-12-02'); assert.ok(pack.end >= '2026-12-07');
      assert.ok(!pack.cancelled && !pack.deleted && !pack.openingUsed);
    }
    if(snaps[7].exists) {
      assert.equal(snaps[7].data().fingerprint,plan.fingerprint);
      assert.ok(snaps.slice(8).every(s=>s.exists),'Partial fixture');
      return {alreadyPresent:true,created:0};
    }
    assert.ok(snaps.slice(8).every(s=>!s.exists),'Collision: refuse overwrite');
    assert.ok(Date.now() < Date.parse('2026-12-03T17:00:00Z'),'Future fixture appointment has elapsed');
    if(!write)return {dryRun:true,documents:13};
    for(const d of plan.documents)tx.create(db.doc(d.path),d.data);
    tx.create(db.doc(MANIFEST),{fingerprint:plan.fingerprint,paths:plan.documents.map(d=>d.path)});
    return {created:13};
  });
}
async function main(){
  guard(); const admin=require('../backend/firebaseAdmin');
  const app=admin.initializeApp({projectId:'demo-byl-video'});
  try { console.log(JSON.stringify(await apply(admin.firestore(),buildPlan(),process.argv.includes('--apply')))); }
  finally {await admin.deleteApp(app);}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={buildPlan,apply,MANIFEST};
