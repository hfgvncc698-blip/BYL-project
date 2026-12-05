'use strict';
const assert=require('node:assert/strict');
const {buildPlan}=require('./prepareClubVideoPackCalendar.cjs');
const {calculatePacks}=require('../backend/utils/clubSessionPacks');
const {collectiveAttendance}=require('../backend/utils/clubClientAdministration');
const plan=buildPlan();
assert.equal(plan.documents.length,12);
assert.equal(new Set(plan.documents.map(d=>d.path)).size,12);
assert.ok(plan.documents.every(d=>!d.path.includes('payment')&&!d.path.includes('sessionPacks')));
for(let person=1;person<=2;person++){
 const cid=`video-club-offers-client-0${person}`;
 const appointments=plan.documents.filter(d=>d.path.includes('/appointments/') && d.path.includes(`calendar-${person}-`));
 const events=appointments.map(({path,data:d})=>({id:path.split('/').at(-1),title:d.title,type:d.type,startsAt:+d.startsAt,status:d.status,
  attendance:person===1?(d.status==='validée'?'present':'unknown'):collectiveAttendance({...d,startsAt:+d.startsAt},cid,{},Date.parse('2026-12-03T12:00:00Z')),
  reserved:d.status==='à venir'}));
 const result=calculatePacks([{id:'pack',quantity:10,type:person===1?'individual':'group',start:'2026-12-02',end:'2027-06-02'}],events,Date.parse('2026-12-03T12:00:00Z'));
 const p=result.packs[0];assert.deepEqual([p.used,p.remaining,p.reserved,p.available],[1,9,2,7]);
 assert.equal(p.history.length,1);assert.equal(result.uncovered.length,0);
}
console.log('PASS calendar fixtures: actual attendance helpers derive 1 used, 9 remaining, 2 reserved, 7 available');
