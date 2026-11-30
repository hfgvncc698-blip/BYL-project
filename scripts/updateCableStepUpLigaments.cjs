const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {initializeApp,cert}=require('firebase-admin/app');const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'docs/agents/stepup-ligaments-2026-11-30');
const ids=['step_up_poulie','step_up_poulie_prise_meme_cote','step_up_poulie_prise_cote_oppose','step_up_poulie_lateral'];
const labels={
fr:['Ligament croisé antérieur du genou (stabilisation passive)','Ligament croisé postérieur du genou (stabilisation passive)','Ligament collatéral tibial du genou (stabilisation passive)','Ligament collatéral fibulaire du genou (stabilisation passive)'],
en:['Anterior cruciate ligament of the knee (passive stability)','Posterior cruciate ligament of the knee (passive stability)','Tibial collateral ligament of the knee (passive stability)','Fibular collateral ligament of the knee (passive stability)'],
es:['Ligamento cruzado anterior de la rodilla (estabilidad pasiva)','Ligamento cruzado posterior de la rodilla (estabilidad pasiva)','Ligamento colateral tibial de la rodilla (estabilidad pasiva)','Ligamento colateral fibular de la rodilla (estabilidad pasiva)'],
it:['Legamento crociato anteriore del ginocchio (stabilità passiva)','Legamento crociato posteriore del ginocchio (stabilità passiva)','Legamento collaterale tibiale del ginocchio (stabilità passiva)','Legamento collaterale fibulare del ginocchio (stabilità passiva)'],
de:['Vorderes Kreuzband des Knies (passive Stabilität)','Hinteres Kreuzband des Knies (passive Stabilität)','Tibiales Seitenband des Knies (passive Stabilität)','Fibulares Seitenband des Knies (passive Stabilität)'],
ru:['Передняя крестообразная связка колена (пассивная стабилизация)','Задняя крестообразная связка колена (пассивная стабилизация)','Большеберцовая коллатеральная связка колена (пассивная стабилизация)','Малоберцовая коллатеральная связка колена (пассивная стабилизация)'],
ar:['الرباط الصليبي الأمامي للركبة (الثبات السلبي)','الرباط الصليبي الخلفي للركبة (الثبات السلبي)','الرباط الجانبي الظنبوبي للركبة (الثبات السلبي)','الرباط الجانبي الشظوي للركبة (الثبات السلبي)']};
const names=['Step-Up Poulie','Step-Up Poulie — Prise du même côté','Step-Up Poulie — Prise du côté opposé','Step-Up Poulie Latéral'];
const fields=['tendons_sollicites','tendons_solicites'];const patch={};
for(const f of fields){patch[f]=labels.fr;for(const [lang,values]of Object.entries(labels))patch[`translations.${lang}.${f}`]=values;}
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
const other=d=>{d=JSON.parse(JSON.stringify(d));delete d.updatedAt;for(const f of fields){delete d[f];for(const lang of Object.keys(labels))if(d.translations?.[lang])delete d.translations[lang][f];}return d;};
const key=JSON.parse(fs.readFileSync(path.join(root,'backend/serviceAccountKey.json')));assert.equal(key.project_id,'boost-your-life-f6b3e');assert(!process.env.FIRESTORE_EMULATOR_HOST);
initializeApp({credential:cert(key)});const db=getFirestore();
(async()=>{
const refs=ids.map(id=>db.doc('training/'+id)),before=await db.getAll(...refs);
for(const [i,d]of before.entries()){assert(d.exists);assert.equal(d.get('id'),ids[i]);assert.equal(d.get('nom'),names[i]);for(const f of fields){assert(!d.get(f)?.length,'Existing field requires review');for(const lang of Object.keys(labels))assert(!d.get(`translations.${lang}.${f}`)?.length,'Existing translation requires review');}}
const hashes=before.map(d=>hash(d.data())),payloadHash=hash(patch),commit=process.argv.includes('--commit');
if(!commit){fs.writeFileSync(path.join(dir,'dry-run.json'),JSON.stringify({ids,hashes,payloadHash,patch},null,2));console.log(JSON.stringify({dryRun:true,documents:4,languages:Object.keys(labels),payloadHash}));return;}
const reviewed=JSON.parse(fs.readFileSync(path.join(dir,'dry-run.json')));assert.equal(reviewed.payloadHash,payloadHash);assert.deepEqual(reviewed.hashes,hashes);
fs.writeFileSync(path.join(dir,'before.json'),JSON.stringify(before.map(d=>({path:d.ref.path,data:d.data()})),null,2),{mode:0o600});
const batch=db.batch();refs.forEach((ref,i)=>batch.update(ref,{...patch,updatedAt:FieldValue.serverTimestamp()},{lastUpdateTime:before[i].updateTime}));await batch.commit();
const after=await db.getAll(...refs);after.forEach((d,i)=>{for(const [k,v]of Object.entries(patch))assert.deepEqual(d.get(k),v);assert.equal(hash(other(d.data())),hash(other(before[i].data())));});
const report={verified:true,documents:refs.map(r=>r.path),payloadHash,otherFieldsUnchanged:true,languages:Object.keys(labels)};fs.writeFileSync(path.join(dir,'completed.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>db.terminate());
