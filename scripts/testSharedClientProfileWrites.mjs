import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {canonicalSharedClientFields as canonical} from '../backend/utils/sharedClientFields.mjs';
const {createSharedClientProfileWrites}=createRequire(import.meta.url)('../backend/utils/sharedClientProfileWrites');
function fixture() {
 const docs=new Map([['users/coach',{role:'coach'}],['clients/client',{createdBy:'coach',linkedUserId:'auth-user',firstName:'Old',lastName:'Name',email:'old@example.invalid',heightCm:170}],['users/auth-user',{role:'particulier',linkedClientId:'client',email:'old@example.invalid'}]]);
 let failCommit=false,authEmail='old@example.invalid',updates=0,collision=false,cutoffs=0;
 const ref=path=>({path});
 const db={collection:name=>({doc:id=>ref(`${name}/${id}`),where:()=>({limit:()=>({query:true})})}),runTransaction:async fn=>{
   const writes=[];
   const result=await fn({get:async r=>r.query?{docs:[]}:{exists:docs.has(r.path),data:()=>structuredClone(docs.get(r.path))},set:(r,value)=>writes.push([r.path,value])});
   if(failCommit && writes.some(([path])=>path==='clients/client')) {failCommit=false;throw Error('commit-unavailable');}
   for(const [path,value]of writes)docs.set(path,{...docs.get(path),...value});
   return result;
 }};
 const service=createSharedClientProfileWrites({db,canonical,timestamp:()=>123,beforeAuthUpdate:async()=>{cutoffs++;},authorize:(actor,client)=>{if(actor.role!=='coach'||client.createdBy!=='coach')throw Object.assign(Error('forbidden'),{status:403});},auth:{getUser:async uid=>{assert.equal(uid,'auth-user');return{uid,email:authEmail};},getUserByEmail:async()=>{if(collision)return{uid:'other'};throw{code:'auth/user-not-found'};},updateUser:async(uid,patch)=>{assert.equal(uid,'auth-user');assert.equal(patch.emailVerified,false);updates++;authEmail=patch.email;}}});
 return {service,docs,fail:()=>{failCommit=true;},collision:()=>{collision=true;},auth:()=>({email:authEmail,updates,cutoffs})};
}
const args={actorId:'coach',clientId:'client'};
const f=fixture();
const profile=await f.service.patchProfile({...args,body:{firstName:'New',heightCm:0,expectedFields:{firstName:'Old',heightCm:170}}});
assert.equal(profile.profile.firstName,'New');assert.equal(f.docs.get('users/auth-user').height,0);assert.equal(f.auth().updates,0);
await assert.rejects(f.service.patchProfile({...args,body:{firstName:'stale',expectedFields:{firstName:'Old'}}}),e=>e.status===409);
await f.service.patchProfile({...args,body:{lastName:'Disjoint',expectedFields:{lastName:'Name'}}});
assert.equal(f.docs.get('clients/client').firstName,'New');
f.fail();await assert.rejects(f.service.patchProfile({...args,body:{heightCm:null,expectedFields:{heightCm:0}}}));
assert.equal(f.docs.get('clients/client').heightCm,0);assert.equal(f.docs.get('users/auth-user').heightCm,0);
const body={email:'new@example.invalid',expectedFields:{email:'old@example.invalid'},emailOperationId:'operation-test-0001'};
f.fail();await assert.rejects(f.service.patchEmail({...args,body}),e=>e.status===503&&e.retryable);
assert.equal(f.auth().email,'new@example.invalid');assert.equal(f.docs.get('clients/client').email,'old@example.invalid');
const recovery=await f.service.pendingEmail(args);assert.equal(recovery.operation.emailOperationId,body.emailOperationId);
await assert.rejects(f.service.patchEmail({...args,body:{...body,emailOperationId:'operation-test-0002'}}),e=>e.code==='client-email-operation-in-progress');
await f.service.patchEmail({...args,body});assert.equal(f.auth().updates,1);assert.equal(f.docs.get('users/auth-user').email,body.email);
await f.service.patchEmail({...args,body});assert.equal(f.auth().updates,1);
const c=fixture();c.collision();await assert.rejects(c.service.patchEmail({...args,body}),e=>e.code==='email-belongs-to-another-account');assert.equal(c.auth().updates,0);
const foreign=fixture();foreign.docs.get('users/auth-user').linkedClientId='someone-else';await assert.rejects(foreign.service.patchProfile({...args,body:{firstName:'bad',expectedFields:{firstName:'Old'}}}),e=>e.status===403);
console.log('PASS shared profile transaction CAS, disjoint edits, linked-user mirror, atomic failure, email post-Auth recovery/idempotency/lock, collision and foreign linkage.');
