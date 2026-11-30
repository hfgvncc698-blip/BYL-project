import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {canonicalSharedClientFields as canonical} from '../backend/utils/sharedClientFields.mjs';
const require=createRequire(import.meta.url);
const projectId='demo-byl-shared-profile';
assert.equal(process.env.GCLOUD_PROJECT,projectId);
assert.match(process.env.FIRESTORE_EMULATOR_HOST||'',/^127\.0\.0\.1:\d+$/);
const admin=require('../backend/firebaseAdmin');
admin.initializeApp({projectId});const db=admin.firestore();
const {createSharedClientProfileWrites}=require('../backend/utils/sharedClientProfileWrites');
let updates=0,authEmail='old@example.invalid';
const service=createSharedClientProfileWrites({db,canonical,timestamp:()=>admin.firestore.FieldValue.serverTimestamp(),beforeAuthUpdate:async()=>{},authorize:(actor,client)=>{if(actor.role!=='coach'||client.createdBy!=='coach')throw Error('forbidden');},auth:{getUser:async()=>({uid:'account',email:authEmail}),getUserByEmail:async()=>{throw{code:'auth/user-not-found'};},updateUser:async(_,patch)=>{updates++;authEmail=patch.email;}}});
const args={actorId:'coach',clientId:'client'};
try {
 await db.doc('users/coach').set({role:'coach'});
 await db.doc('clients/client').set({createdBy:'coach',linkedUserId:'account',firstName:'Old',lastName:'Name',email:'old@example.invalid',emailLower:'old@example.invalid'});
 await db.doc('users/account').set({role:'particulier',linkedClientId:'client',settings:{other:'keep'}});
 const results=await Promise.allSettled(['First','Second'].map(firstName=>service.patchProfile({...args,body:{firstName,expectedFields:{firstName:'Old'}}})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
 await Promise.all([
  service.patchProfile({...args,body:{heightCm:180,expectedFields:{heightCm:null}}}),
  service.patchProfile({...args,body:{weightKg:80,expectedFields:{weightKg:null}}}),
 ]);
 await service.patchProfile({...args,body:{preferredLang:'de',expectedFields:{preferredLang:''}}});
 const client=(await db.doc('clients/client').get()).data(),user=(await db.doc('users/account').get()).data();
 assert.equal(client.heightCm,180);assert.equal(client.weightKg,80);
 assert.equal(user.heightCm,180);assert.equal(user.weightKg,80);assert.equal(user.settings.other,'keep');
 const body={email:'new@example.invalid',expectedFields:{email:'old@example.invalid'},emailOperationId:'emulator-operation-0001'};
 await service.patchEmail({...args,body});await service.patchEmail({...args,body});assert.equal(updates,1);
 assert.equal((await db.doc('users/account').get()).data().email,'new@example.invalid');
 assert.equal((await service.pendingEmail(args)).operation.status,'complete');
 console.log('PASS actual Firestore transactions: competing same-field CAS, concurrent disjoint fields, linked mirror, nested settings preserved, email receipt idempotency. Auth fully mocked.');
} finally {
 for(const collection of await db.listCollections())await db.recursiveDelete(collection);
 assert.equal((await db.listCollections()).length,0);
 await admin.deleteApp(admin.app());
}
