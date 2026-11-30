// Explicit, create-only catalogue maintenance for the owner-requested cable step-ups.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {initializeApp,cert}=require('firebase-admin/app');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'docs/agents/stepup-menu-2026-11-27');
const payloadText=fs.readFileSync(path.join(dir,'payload.json'),'utf8'),items=JSON.parse(payloadText);
const payloadHash=crypto.createHash('sha256').update(payloadText).digest('hex');
const commit=process.argv.includes('--commit');
const expected=['step_up_poulie','step_up_poulie_prise_meme_cote','step_up_poulie_prise_cote_oppose','step_up_poulie_lateral'];
if(JSON.stringify(items.map(x=>x.id))!==JSON.stringify(expected))throw Error('Unexpected target documents');
for(const item of items){
 if(item.categorie!=='training'||item.status!=='pending'||item.validatedAt!==null||item.validatedBy!==null)throw Error('Unexpected review state');
 if(['image','image_homme','image_femme','video'].some(k=>item[k]!==''))throw Error('Media must remain empty');
 for(const lang of ['fr','en','es','it','de','ru','ar']) for(const k of ['Positionnement','Mouvement','Retour','Respiration','Posture'])if(!item.translations?.[lang]?.consignes?.[k]?.trim())throw Error('Missing translated instruction');
 for(const v of item.variantes)if(v.collection!=='training'||(!expected.includes(v.docId)&&v.docId!=='Step-Up')||v.docId===item.id)throw Error('Unexpected variant reference');
}
const keyPath=[path.join(root,'boost-your-life-f6b3e-firebase-adminsdk-fbsvc-f200c38fb3.json'),path.join(root,'backend/serviceAccountKey.json')].find(p=>fs.existsSync(p));
if(!keyPath)throw Error('Local administrator credential unavailable');
const key=JSON.parse(fs.readFileSync(keyPath,'utf8'));if(key.project_id!=='boost-your-life-f6b3e'||process.env.FIRESTORE_EMULATOR_HOST)throw Error('Unexpected project/environment');
initializeApp({credential:cert(key)});const db=getFirestore();
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
(async()=>{
 const originals=await db.getAll(...['Step-Up','Step-Up_Barre','Step-Up_Haltères'].map(id=>db.doc('training/'+id)));
 if(originals.some(x=>!x.exists)||originals[0].get('id')!=='T011')throw Error('Original references changed');
 const originalHashes=Object.fromEntries(originals.map(d=>[d.id,digest(d.data())]));
 const found=[];
 for(const prefix of ['Step','step','Montée','Montee','Cable Step','Cable step']){
  const snap=await db.collection('training').orderBy('nom').startAt(prefix).endAt(prefix+'\uf8ff').limit(30).get();
  if(snap.size===30)throw Error('Truncated duplicate lookup');
  for(const d of snap.docs)if(/poulie|cable|câble/i.test(d.get('nom')||''))found.push(d.id);
 }
 if(found.length)throw Error('Cable variant already present; manual review required: '+found.join(','));
 const refs=items.map(x=>db.doc('training/'+x.id));const existing=await db.getAll(...refs);
 if(existing.some(d=>d.exists))throw Error('A target exists; no overwrite permitted');
 const report={project:'boost-your-life-f6b3e',operation:'create-only',payloadHash,targets:refs.map(r=>r.path),originalHashes,commit,created:false};
 if(commit){
  const plan=JSON.parse(fs.readFileSync(path.join(dir,'dry-run.json'),'utf8'));
  if(plan.payloadHash!==payloadHash)throw Error('Payload differs from reviewed dry run');
  const batch=db.batch();items.forEach((item,i)=>batch.create(refs[i],{...item,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()}));
  await batch.commit();report.created=true;
  const saved=await db.getAll(...refs);report.verified=saved.every((d,i)=>d.exists&&Object.entries(items[i]).every(([k,v])=>digest(d.get(k))===digest(v)));
  const after=await db.getAll(...originals.map(x=>x.ref));report.originalsUnchanged=after.every(d=>digest(d.data())===originalHashes[d.id]);
  fs.writeFileSync(path.join(dir,'created.json'),JSON.stringify(report,null,2));
  if(!report.verified||!report.originalsUnchanged)throw Error('Post-write verification requires review');
 }else fs.writeFileSync(path.join(dir,'dry-run.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>db.terminate());
