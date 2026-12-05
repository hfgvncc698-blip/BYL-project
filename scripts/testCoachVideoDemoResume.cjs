'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {prepareResume,verifyResume,inspectExport}=require('./coachVideoDemoResume.cjs');
const {copyGenerationCatalogues}=require('./runCoachVideoDemo.cjs');
(async()=>{
const root=fs.mkdtempSync('/private/tmp/byl-resume-test-'),snapshot=fs.mkdtempSync('/private/tmp/byl-video-');const originalFetch=global.fetch;
try {
 fs.mkdirSync(path.join(snapshot,'src'));fs.writeFileSync(path.join(snapshot,'src/firebaseConfig.js'),"const config={projectId:'demo-byl-video'};connectFirestoreEmulator(db,'127.0.0.1',8186);connectAuthEmulator(auth,'http://127.0.0.1:9196');");
 fs.mkdirSync(path.join(root,'auth_export'));fs.mkdirSync(path.join(root,'firestore_export'));
 fs.writeFileSync(path.join(root,'firebase-export-metadata.json'),JSON.stringify({auth:{path:'auth_export'},firestore:{path:'firestore_export',metadata_file:'firestore_export/metadata'}}));
 fs.writeFileSync(path.join(root,'auth_export/accounts.json'),JSON.stringify({users:[{localId:'video-coach'}]}));fs.writeFileSync(path.join(root,'firestore_export/metadata'),'metadata');fs.writeFileSync(path.join(root,'firestore_export/output-0'),'fake data');
 assert.throws(()=>verifyResume(root,snapshot));
 global.fetch=async url=>({json:async()=>url.endsWith('/status')?{project:'demo-byl-video',localOnly:true,ports:{firestore:8186,auth:9196}}:{uid:'video-coach',email:'coach@example.invalid',password:'fake-password',summary:{clients:12}}});
 const result=await prepareResume(root,snapshot);assert.equal(result.accountCount,1);assert.equal(verifyResume(root,snapshot).fixture.summary.clients,12);
 fs.appendFileSync(path.join(root,'firestore_export/output-0'),'changed');assert.throws(()=>verifyResume(root,snapshot),/changed/);fs.writeFileSync(path.join(root,'firestore_export/output-0'),'fake data');
 const metadata=fs.readFileSync(path.join(root,'firebase-export-metadata.json'),'utf8');fs.writeFileSync(path.join(root,'firebase-export-metadata.json'),JSON.stringify({auth:{path:'auth_export'}}));assert.throws(()=>inspectExport(root));fs.writeFileSync(path.join(root,'firebase-export-metadata.json'),metadata);
 fs.unlinkSync(path.join(root,'firestore_export/output-0'));fs.symlinkSync('/etc/hosts',path.join(root,'firestore_export/output-0'));assert.throws(()=>inspectExport(root));fs.unlinkSync(path.join(root,'firestore_export/output-0'));fs.writeFileSync(path.join(root,'firestore_export/output-0'),'fake data');
 const config=fs.readFileSync(path.join(snapshot,'src/firebaseConfig.js'),'utf8');fs.writeFileSync(path.join(snapshot,'src/firebaseConfig.js'),config.replace('demo-byl-video','production'));assert.throws(()=>verifyResume(root,snapshot));fs.writeFileSync(path.join(snapshot,'src/firebaseConfig.js'),config);
 copyGenerationCatalogues(snapshot);for(const file of ['training.json','warmup.json','cooldown.json','ergometre.json'])assert.equal(fs.readFileSync(path.join(snapshot,file),'utf8'),fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
 console.log('PASS checkpoint round-trip, corruption, missing Auth/Firestore metadata, symlinks, wrong snapshot project, exact generation catalogues');
}finally{global.fetch=originalFetch;fs.rmSync(root,{recursive:true,force:true});fs.rmSync(snapshot,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
