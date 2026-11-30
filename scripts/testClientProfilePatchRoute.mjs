import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { readClientProfile } from '../src/utils/clientProfileRead.js';
const source = readFileSync('backend/routes/clubs.js','utf8');
const start = source.indexOf('function clientOptionalProfilePatch(');
const end = source.indexOf('\nrouter.', source.indexOf('router.patch("/clients/:clientId"',start)+10);
async function scenario(body, forbidden = false) {
 const existing = {createdBy:'coach',firstName:'Original',prenom:'LegacyName',lastName:'Client',email:'client@example.invalid',emailLower:'client@example.invalid',preferredLang:'de',langue:'de',goal:'old',objectifs:'old',niveauSportif:'old',heightCm:170,height:180,weightKg:70,weight:80,uid:'client-user'};
 const writes=[]; let authCalls=0, route, status=200;
 const clientRef={id:'client',get:async()=>({exists:true,data:()=>existing}),set:async value=>writes.push(value)};
 const context={
  router:{get:()=>{},patch:(_path,_guard,fn)=>{route=fn;}},requireFirebaseAuth:()=>{},
  getRequester:async()=>({role:'coach'}),assertClientManager:()=>true,isAdminRequester:()=>false,belongsToClub:()=>false,
  cleanText:(value,max)=>String(value??'').trim().slice(0,max),normalizeEmail:value=>String(value??'').trim().toLowerCase(),
  langCodeFromAny:value=>value||'fr',timestampFromDateInput:value=>value?`date:${value}`:null,
  db:{collection:name=>{assert.equal(name,'clients');return {doc:id=>{assert.equal(id,'client');return clientRef;}};}},
  admin:{firestore:{FieldValue:{serverTimestamp:()=>123}},auth:()=>{authCalls++;throw Error('Unexpected auth operation');}},
  console:{info(){},error(){}},
 };
 vm.createContext(context);vm.runInContext(source.slice(start,end),context);
 await route({auth:{uid:forbidden?'other':'coach'},params:{clientId:'client'},body},{status:value=>{status=value;return {json(){}};},json(){}});
 return {existing,writes,authCalls,status};
}
const omitted=await scenario({notes:'private'});
assert.equal(omitted.status,200);assert.equal(omitted.writes.length,1);assert.equal(omitted.authCalls,0);
assert.deepEqual(Object.keys(omitted.writes[0]),['updatedAt']);
assert.equal(omitted.existing.prenom,'LegacyName');
const values=await scenario({heightCm:0,weightKg:0,objectifs:'new',niveauSportif:'beginner'});
assert.equal(values.status,200);assert.equal(values.authCalls,0);
assert.equal(values.writes[0].heightCm,0);assert.equal(values.writes[0].poids,0);
assert.equal(values.writes[0].goal,'new');assert.equal(values.writes[0].sportLevel,'beginner');
const clear=await scenario({goal:'',level:null});
const merged={...clear.existing,...clear.writes[0]};
assert.equal(merged.goal||merged.objectif||merged.objectifs||'', '');
assert.equal(merged.level||merged.niveau||merged.niveauSportif||merged.sportLevel||'', '');
const denied=await scenario({heightCm:0},true);
assert.equal(denied.status,403);assert.equal(denied.writes.length,0);assert.equal(denied.authCalls,0);
console.log('PASS actual client PATCH route: omission preserves identity/profile, no auth side effects, zero, legacy aliases, complete clearing and owner denial.');

const clearedBody = await scenario({heightCm:null,weightKg:''});
const projected = readClientProfile({...clearedBody.existing,...clearedBody.writes[0]});
assert.equal(projected.heightCm,null);
assert.equal(projected.weightKg,null);
const legacyBody = await scenario({height:181,weight:81});
assert.equal(legacyBody.writes[0].heightCm,181);
assert.equal(legacyBody.writes[0].weightKg,81);
console.log('PASS height/weight legacy input and clearing through actual readClientProfile projection.');
