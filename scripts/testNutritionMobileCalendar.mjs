import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { nutritionCalendarHistory } from '../src/utils/nutritionCalendarHistory.js';
import { coachEventDisplayState } from '../src/utils/calendarEventAppearance.mjs';
const source = fs.readFileSync('src/components/CoachDashboard.jsx', 'utf8');
const at = new Date(2026, 10, 30, 10);
const start = new Date(2026, 10, 30);
const raw = {id:'event',_sourceId:'event',clientId:'client',eventType:'nutrition_appointment',start:at,end:new Date(+at+1800000),status:'à venir'};
const row = {id:'assessment',clientId:'client',createdBy:'coach',createdAt:at,validated:true,calendarEventId:'event'};
const render = (events, rows) => {
  const context = {Date, sessions:events, calendarSessions:nutritionCalendarHistory(events, rows, [{id:'client'}], 'coach', ()=>'Bilan fictif'),
    useMemo:fn=>fn(), mobileCalendarWeekOffset:0, startOfWeek:()=>new Date(start), formatLocalDateKey:d=>d.toISOString().slice(0,10),
    coachEventDisplayState, mobileCalendarSelectedDay:{date:start}};
  for (const [name, endMarker] of [['mobileCalendarDays','  useEffect('],['mobileCalendarDaySessions','  const mobileCalendarVisibleDaySessions']]) {
    const begin = source.indexOf(`  const ${name} = useMemo(`);
    const end = source.indexOf(endMarker, begin);
    assert.ok(begin>0 && end>begin);
    context[name]=vm.runInNewContext(`${source.slice(begin,end)}; ${name}`,context);
  }
  return context;
};
const valid=render([raw],[row]);
assert.equal(valid.mobileCalendarDaySessions.length,1);
assert.equal(coachEventDisplayState(valid.mobileCalendarDaySessions[0]),'validated');
assert.equal(valid.mobileCalendarDays[0].done,1);
assert.equal(valid.mobileCalendarDays[0].planned,0);
assert.equal(raw.status,'à venir','no source mutation or persisted attendance change');
for(const rows of [[{...row,validated:false}],[{...row,createdBy:'other'}],[{...row,clientId:'other'}]]) {
  const result=render([raw],rows);
  assert.equal(result.mobileCalendarDays[0].done,0);
  assert.equal(result.mobileCalendarDaySessions[0].status,'à venir');
}
assert.equal(coachEventDisplayState(render([{...raw,status:'annulée'}],[row]).mobileCalendarDaySessions[0]),'cancelled');
assert.equal(render([],[row]).mobileCalendarDaySessions.length,1,'historical validated assessment visible on mobile');
assert.equal(render([],[{...row,createdAt:new Date(2026,11,1)}]).mobileCalendarDaySessions.length,0,'selected day filter preserved');
assert.match(source.slice(source.indexOf('mobileCalendarVisibleDaySessions.map'), source.indexOf('mobileCalendarDaySessions.length > mobileCalendarVisibleDaySessions.length')), /const isDone = displayState === "validated"/);
console.log('PASS mobile/desktop nutrition validation parity, historical assessments, drafts, cancelled, ownership and date filtering.');
