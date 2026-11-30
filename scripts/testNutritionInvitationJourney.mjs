// Dedicated demo emulators only. Real nutrition orchestration, server handlers,
// Firebase action codes and MIME generation; SMTP is replaced by a local inbox.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { initializeApp, deleteApp } from 'firebase/app';
import * as authSdk from 'firebase/auth';
import * as firestore from 'firebase/firestore';
import * as calendar from '../src/utils/nutritionAssessmentCalendar.js';
import { nutritionIdentityError } from '../src/utils/nutritionLoading.js';
import { accountActionErrorStatus } from '../src/utils/accountActionError.js';

const projectId = 'demo-byl-nutrition-invite';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
for (const key of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST']) assert.match(process.env[key] || '', /^127\.0\.0\.1:\d+$/);
const require = createRequire(import.meta.url);
const admin = require('../backend/firebaseAdmin');
admin.initializeApp({projectId});
const adb = admin.firestore();
const app = initializeApp({projectId, apiKey:'demo-key'});
const auth = authSdk.getAuth(app);
authSdk.connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, {disableWarnings:true});
const db = firestore.getFirestore(app);
const [host,port] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
firestore.connectFirestoreEmulator(db,host,Number(port));
const inbox=[];
const nodemailer = require('../backend/node_modules/nodemailer');
const transport = nodemailer.createTransport({streamTransport:true,buffer:true,newline:'unix'});
const pending=[];
const routes = new Map();
function loadRoutes(file,prefix) {
 const localRequire=createRequire(new URL('../backend/routes/'+file,import.meta.url));
 const router=Object.fromEntries(['get','post','put','patch','delete'].map(method=>[method,(path,...handlers)=>routes.set(method.toUpperCase()+' '+prefix+path,handlers.at(-1))]));
 vm.runInNewContext(readFileSync(new URL('../backend/routes/'+file,import.meta.url),'utf8'),{
  require(name){
   if(name==='express')return {Router:()=>router};
   if(name==='nodemailer')return {createTransport:()=>({sendMail:async message=>{const result=await transport.sendMail(message);inbox.push({...message,mime:result.message});return {...result,accepted:[message.to]};}})};
   return localRequire(name);
  },module:{exports:{}},process:{env:{SMTP_HOST:'inbox.invalid',SMTP_USER:'notifications@example.invalid',SMTP_PASS:'test-only',PUBLIC_FRONTEND_BASE_URL:'https://byl-test.example.invalid'}},
  console,URL,URLSearchParams,AbortSignal,Buffer,setTimeout,clearTimeout,
 });
}
loadRoutes('clubs.js','/clubs');
loadRoutes('clientProfile.js','/client-profile');
async function apiFetch(path,options={}) {
 const url=new URL(path,'https://test.invalid');
 const handler=routes.get((options.method||'GET')+' '+url.pathname);
 assert(handler,path);
 return new Promise((resolve,reject)=>{
  const user=auth.currentUser;const req={auth:{uid:user.uid,email:user.email},body:options.body?JSON.parse(options.body):{},query:Object.fromEntries(url.searchParams),params:{},headers:{}};
  let code=200;
  const res={headersSent:false,status(value){code=value;return this;},json(data){this.headersSent=true;if(code>=400)reject(Object.assign(Error(data.error),{status:code,data}));else resolve(data);return this;}};
  const work=Promise.resolve(handler(req,res));pending.push(work);work.catch(reject);
 });
}
const coachId='nutrition-invitation-test-coach';
let clientId;
const steps=[];
try {
 await admin.auth().createUser({uid:coachId,email:'coach@example.invalid',emailVerified:true});
 await adb.doc('users/'+coachId).set({role:'coach',firstName:'Test',lastName:'Coach',subscriptionStatus:'active',hasActiveSubscription:true,modules:['sport','nutrition'],proAccess:{modules:['sport','nutrition'],clientLimit:null}});
 await authSdk.signInWithCustomToken(auth,await admin.auth().createCustomToken(coachId));
 const source=readFileSync('src/utils/nutritionPrefill.js','utf8').replace(/^import[\s\S]*?from\s+["'][^"']+["'];\s*/gm,'').replace(/\bexport\s+/g,'');
 const bindings={...firestore,...calendar,db,apiFetch,nutritionIdentityError,i18n:{language:'fr',t:(_key,fallback)=>fallback}};
 const create=new Function(...Object.keys(bindings),source+';return createNutritionAssessmentFromProfile;')(...Object.values(bindings));
 const result=await create({profile:{prenom:'Test',nom:'Invitation nutrition',email:'nutrition-invitation@example.invalid',dateNaissance:'1990-01-01',langue:'fr',sexe:'Femme',objectif:'Rééquilibrage alimentaire',heightCm:170,weightKg:65},createdByUid:coachId});
 clientId=result.clientId;
 await Promise.all(pending);
 assert((await adb.doc(`clients/${clientId}/nutrition_assessments/${result.assessmentId}`).get()).exists);
 assert.equal(inbox.length,1);
 steps.push('Nutrition creation: account, client dossier and assessment created; exactly one invitation captured.');
 // Sharing while setup is pending must use the BYL completion flow, with a fresh code.
 const share = () => apiFetch('/clubs/nutrition-share-email', {method:'POST',body:JSON.stringify({clientId,assessmentId:result.assessmentId})});
 await share(); const firstShare=inbox.at(-1);
 await share(); const mail=inbox.at(-1);
 const codeFrom = message => new URL(message.html.match(/href="([^"]*\/activate-account\?[^"]+)"/)[1].replaceAll('&amp;','&')).searchParams.get('oobCode');
 assert.notEqual(codeFrom(firstShare),codeFrom(mail));

 const href=mail.html.match(/href="([^"]*\/activate-account\?[^"]+)"/)[1].replaceAll('&amp;','&');
 const params=new URL(href).searchParams;
 assert.equal(params.get('mode'),'resetPassword');
 assert.equal(params.get('next'),'/nutrition');
 const oobCode=params.get('oobCode');assert(oobCode);
 const page=readFileSync('src/pages/ActivateAccount.jsx','utf8');
 const effect=page.slice(page.indexOf('    let cancelled = false;'),page.indexOf('\n  }, [isEmailVerification'));
 let status,email;let failure;
 const effectBindings={isPendingPreview:false,isEmailVerification:false,isLocalPreview:false,oobCode,params,user:null,auth,accountActionErrorStatus,setStatus:value=>{status=value;},setEmail:value=>{email=value;},verifyPasswordResetCode:async(...args)=>{if(failure)throw failure;return authSdk.verifyPasswordResetCode(...args);}};
 const check=async()=>{new Function(...Object.keys(effectBindings),effect)(...Object.values(effectBindings));for(let i=0;i<100&&status==='checking';i++)await new Promise(r=>setTimeout(r,20));};
 failure={code:'auth/network-request-failed'};status='checking';await check();assert.equal(status,'verification-error');
 failure=null;status='checking';await check();assert.equal(status,'ready');assert.equal(email,mail.to);
 status='checking';await check();assert.equal(status,'ready','Reopening without submitting must not consume the invitation');
 steps.push('Captured email link verified; network error is recoverable; reopening preserves the code.');
 const handler=page.slice(page.indexOf('  const finishActivation ='),page.indexOf('  const verifiedDestination ='));
 let destination;let welcomeCalls=0;
 const finishBindings={params,isRecovery:false,password:'Local-Test-Only-483!',confirmation:'Local-Test-Only-483!',email,auth,oobCode,lang:'fr',copy:{},setMessage:value=>{if(value)throw Error(value);},setStatus:value=>{status=value;},confirmPasswordReset:authSdk.confirmPasswordReset,signInWithEmailAndPassword:authSdk.signInWithEmailAndPassword,apiFetch,getFunctions:()=>null,httpsCallable:()=>async()=>{welcomeCalls++;},navigate:value=>{destination=value;},console};
 await new Function(...Object.keys(finishBindings),handler+';return finishActivation;')(...Object.values(finishBindings))({preventDefault(){}});
 assert.equal(destination,'/nutrition');assert.equal(welcomeCalls,1);
 assert.equal(auth.currentUser.uid,clientId);
 assert.equal((await adb.doc('users/'+clientId).get()).data().passwordSetupRequired,false);
 assert.equal((await adb.doc('clients/'+clientId).get()).data().passwordSetupRequired,false);
 await assert.rejects(authSdk.verifyPasswordResetCode(auth,oobCode));
 status='checking';await check();assert.equal(status,'invalid');
 steps.push('Password set, sign-in successful, server activation completed, client destination reached; consumed link rejected.');
 await authSdk.signInWithCustomToken(auth,await admin.auth().createCustomToken(coachId));
 await share();
 assert(inbox.at(-1).html.includes('/nutrition?lang=fr'));
 assert(!inbox.at(-1).html.includes('oobCode'));
 steps.push('Repeated pending invitations use fresh codes; activated clients receive a protected nutrition link without reset.');
 mkdirSync('/tmp/byl-invitation-test',{recursive:true});
 writeFileSync('/tmp/byl-invitation-test/invitation.eml',mail.mime);
} finally {
 await Promise.allSettled(pending);
 await authSdk.signOut(auth);
 // This dedicated demo project contains only fixtures from this test.
 for(const collection of await adb.listCollections()) await adb.recursiveDelete(collection);
 for(const user of (await admin.auth().listUsers()).users) await admin.auth().deleteUser(user.uid);
 assert.equal((await admin.auth().listUsers()).users.length,0);
 assert.equal((await adb.listCollections()).length,0);
 steps.push('Cleanup verified: no test account, dossier, assessment, session or email event remains.');
 await firestore.terminate(db);await deleteApp(app);await admin.deleteApp(admin.app());
 console.log(steps.join('\n'));
}
