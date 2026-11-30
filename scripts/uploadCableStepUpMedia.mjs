import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {Storage} from '@google-cloud/storage';
import {Firestore,FieldValue} from '@google-cloud/firestore';
const root=path.resolve(import.meta.dirname,'..');
const audit=path.join(root,'docs/agents/stepup-media-2026-11-27');
const commit=process.argv.includes('--commit');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>hash(JSON.stringify(canonical(x)));
const withoutMedia=d=>Object.fromEntries(Object.entries(d).filter(([k])=>!['media','image_homme','image_femme','updatedAt'].includes(k)));
const entries=[
 ['step up poulie','step_up_poulie','Step-Up Poulie'],
 ['Step-Up Poulie — Prise du même côté','step_up_poulie_prise_meme_cote','Step-Up Poulie — Prise du même côté'],
 ['Step-Up Poulie — Prise du côté opposé','step_up_poulie_prise_cote_oppose','Step-Up Poulie — Prise du côté opposé'],
 ['step up latéral','step_up_poulie_lateral','Step-Up Poulie Latéral'],
];
const files=['homme-depart.png','homme-arrivee.png','homme.mp4','femme-depart.png','femme-arrivee.png','femme.mp4'];
const downloads='/Users/tommarie/Downloads';
const plans=entries.map(([folder,id,name])=>{
 const matches=fs.readdirSync(downloads).filter(n=>n.normalize('NFC')===folder);assert.equal(matches.length,1);
 const directory=path.join(downloads,matches[0]);
 const actual=fs.readdirSync(directory).filter(n=>!n.startsWith('.'));assert.equal(actual.length,6);
 return {id,name,folder,files:files.map(file=>{
  const sourceName=id==='step_up_poulie_prise_cote_oppose'&&file==='homme-arrivee.png'?'homme-arriveee.png':file;
  assert(actual.includes(sourceName));const source=path.join(directory,sourceName);assert(!fs.lstatSync(source).isSymbolicLink());
  const bytes=fs.readFileSync(source);assert(bytes.length>0);
  assert(file.endsWith('.png')?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.subarray(4,8).toString()==='ftyp');
  return {sourceName,file,source,size:bytes.length,sha256:hash(bytes),destination:`Exercices/${id}/${file}`};
 })};
});
const manifestHash=digest(plans);
const credentials=JSON.parse(fs.readFileSync(path.join(root,'backend/serviceAccountKey.json')));
assert.equal(credentials.project_id,'boost-your-life-f6b3e');assert(!process.env.FIRESTORE_EMULATOR_HOST&&!process.env.STORAGE_EMULATOR_HOST);
const db=new Firestore({projectId:credentials.project_id,credentials,preferRest:true});
const bucket=new Storage({projectId:credentials.project_id,credentials}).bucket('boost-your-life-f6b3e.firebasestorage.app');
try{
 const refs=plans.map(p=>db.doc(`training/${p.id}`));const before=await db.getAll(...refs);
 before.forEach((d,i)=>{assert(d.exists);assert.equal(d.get('nom'),plans[i].name);assert.equal(d.get('id'),plans[i].id);assert(!d.get('media'));assert(!d.get('image_homme')&&!d.get('image_femme'));});
 const previousHashes=before.map(d=>digest(d.data()));
 const report={project:credentials.project_id,bucket:bucket.name,manifestHash,plans,previousHashes,commit};
 if(!commit){
  for(const p of plans)for(const item of p.files){const [exists]=await bucket.file(item.destination).exists();assert(!exists,`Destination already present: ${item.destination}`);}
  fs.writeFileSync(path.join(audit,'dry-run.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({dryRun:true,manifestHash,documents:4,images:16,videos:8,bytes:plans.flatMap(p=>p.files).reduce((s,f)=>s+f.size,0)}));
 }else{
  const reviewed=JSON.parse(fs.readFileSync(path.join(audit,'dry-run.json')));assert.equal(reviewed.manifestHash,manifestHash);assert.deepEqual(reviewed.previousHashes,previousHashes);
  fs.writeFileSync(path.join(audit,'before.json'),JSON.stringify(before.map(d=>({path:d.ref.path,data:d.data()})),null,2),{mode:0o600});
  const updates=[];const verified=[];
  for(const p of plans){
   const media={homme:{images:[],video:null},femme:{images:[],video:null}};
   for(const item of p.files){
    // Upload the verified buffer so a source-file change cannot race the manifest.
    const bytes=fs.readFileSync(item.source);assert.equal(hash(bytes),item.sha256);
    const object=bucket.file(item.destination);const [exists]=await object.exists();
    if(exists){const [download]=await object.download();assert.equal(hash(download),item.sha256);const [meta]=await object.getMetadata();assert(meta.metadata?.firebaseStorageDownloadTokens);}
    else await object.save(bytes,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:item.file.endsWith('.mp4')?'video/mp4':'image/png',cacheControl:'private, max-age=3600',metadata:{sha256:item.sha256,firebaseStorageDownloadTokens:crypto.randomUUID()}}});
    const [download]=await object.download();assert.equal(hash(download),item.sha256);verified.push({path:item.destination,sha256:item.sha256,bytes:download.length});
    const sex=item.file.startsWith('homme')?'homme':'femme';const value={path:item.destination,url:''};
    if(item.file.endsWith('.mp4'))media[sex].video=value;else media[sex].images.push({key:item.file.includes('depart')?'depart':'arrivee',...value});
   }
   updates.push({media,image_homme:media.homme.images[0].path,image_femme:media.femme.images[0].path});
   console.log(`6 fichiers vérifiés : ${p.name}`);
  }
  fs.writeFileSync(path.join(audit,'uploaded.json'),JSON.stringify({manifestHash,verified},null,2));
  const batch=db.batch();updates.forEach((u,i)=>batch.update(refs[i],{...u,updatedAt:FieldValue.serverTimestamp()},{lastUpdateTime:before[i].updateTime}));await batch.commit();
  const saved=await db.getAll(...refs);
  saved.forEach((d,i)=>{for(const [k,v]of Object.entries(updates[i]))assert.deepEqual(d.get(k),v);assert.equal(digest(withoutMedia(d.data())),digest(withoutMedia(before[i].data())));});
  fs.writeFileSync(path.join(audit,'completed.json'),JSON.stringify({project:credentials.project_id,manifestHash,filesVerified:verified.length,documents:saved.map(d=>d.ref.path),nonMediaUnchanged:true,verified:true},null,2));
  console.log('PASS: 24 médias vérifiés, 4 fiches rattachées, autres champs inchangés.');
 }
}catch(e){console.error(e.message);process.exitCode=1;}finally{await db.terminate();}
