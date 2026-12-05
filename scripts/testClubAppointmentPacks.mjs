import assert from 'node:assert/strict';
import fs from 'node:fs';
import {appointmentPacksUrl, appointmentPacks, requestAppointmentPacks} from '../src/utils/clubAppointmentPacks.mjs';
const event={id:'event-one',clientId:'client-one',type:'sport',startsAt:'2026-12-03T08:00:00Z'};
for(const options of [{open:false},{enabled:false},{loading:true},{event:{...event,type:'group'}},{event:{...event,type:'internal'}},{event:{...event,clientId:''}}])assert.equal(appointmentPacksUrl({open:true,event,...options}),'');
assert.equal(appointmentPacksUrl({open:true,event}),'/clubs/client-administration/client-one/session-packs');
assert.equal(appointmentPacksUrl({open:true,event,coach:true}),'/clubs/coach-clients/client-one/session-packs');
const pack={id:'pack',name:'Coaching',type:'individual',start:'2026-12-03',end:'2026-12-10',remaining:9,quantity:10,reserved:2,available:7,state:'active',amountCents:39000,history:[{private:true}]};
const rows=appointmentPacks([pack,{...pack,id:'zero',remaining:0,available:0,state:'exhausted'},{...pack,id:'other',type:'nutrition'},{...pack,id:'cancelled',cancelled:true},{...pack,id:'deleted',deleted:true},{...pack,id:'old',end:'2026-12-02'}],event);
assert.equal(rows.length,2);assert.equal(rows[0].remaining,9);assert.equal(rows[0].reserved,2);assert.equal(rows[0].available,7);assert.equal(rows[1].remaining,0);assert.equal(rows[0].amountCents,undefined);assert.equal(rows[0].history,undefined);
assert.equal(appointmentPacks([pack],{...event,startsAt:'2026-12-02T23:30:00Z'}).length,1); // Paris = Dec 3
assert.equal(appointmentPacks([{...pack,type:'nutrition'}],{...event,type:'nutrition'}).length,1);
let resolveOld,oldSignal;const results=[];
const cancel=requestAppointmentPacks((_url,{signal})=>{oldSignal=signal;return new Promise(resolve=>{resolveOld=resolve;});},'/old',event,result=>results.push(result));
await Promise.resolve();cancel();assert.ok(oldSignal.aborted);
let resolveNew;const cancelNew=requestAppointmentPacks(()=>new Promise(resolve=>{resolveNew=resolve;}),'/new',event,result=>results.push(result));await Promise.resolve();resolveNew({packs:[{...pack,name:'New client'}]});await new Promise(resolve=>setImmediate(resolve));resolveOld({packs:[pack]});await new Promise(resolve=>setImmediate(resolve));assert.equal(results.length,1);assert.equal(results[0].packs[0].name,'New client');cancelNew();
const failure=[];requestAppointmentPacks(()=>Promise.reject({status:403}),'/denied',event,result=>failure.push(result));await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(failure,[{status:'error',packs:[]}]);
let calls=0;const immediatelyClosed=requestAppointmentPacks(()=>{calls++;return Promise.resolve({packs:[]});},'/closed',event,()=>assert.fail('Closed result'));immediatelyClosed();await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,0);
const timeout=[];let timeoutSignal;requestAppointmentPacks((_url,{signal})=>{timeoutSignal=signal;return new Promise(()=>{});},'/slow',event,result=>timeout.push(result),5);await new Promise(resolve=>setTimeout(resolve,15));assert.ok(timeoutSignal.aborted);assert.deepEqual(timeout,[{status:'error',packs:[]}]);
const phrases=['Coaching individuel','Nutrition','Actualisation…','Chargement impossible.','Réessayer','{{remaining}} / {{total}} séances restantes','{{reserved}} réservées · {{available}} disponibles','Aucun pack pour ce type de séance : rendez-vous hors pack.'];
const key=text=>{let hash=2166136261;for(const char of text)hash=Math.imul(hash^char.charCodeAt(0),16777619);return 't'+(hash>>>0).toString(36);};
for(const lang of ['fr','en','de','es','it','ru','ar']){const dictionary=lang==='fr'?JSON.parse(fs.readFileSync(new URL('../src/i18n/locales/fr/clubRecent.json',import.meta.url))):JSON.parse(fs.readFileSync(new URL(`../src/i18n/locales/${lang}/common.json`,import.meta.url))).clubRecent;for(const phrase of phrases)assert.ok(dictionary[key(phrase)],`${lang}: ${phrase}`);}
console.log('PASS appointment pack scope, no closed/group/admin fetch, server balances, Paris dates, zero visible, no financial fields, cancellation/stale response and 403 isolation, seven languages');
