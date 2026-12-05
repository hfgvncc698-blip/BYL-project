#!/usr/bin/env node
'use strict';
// D4.1: source catalogue read-only; apply is exclusively the running demo emulator.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const COLLECTIONS = ['training', 'warmup', 'cooldown', 'ergometre'];
const PROJECT = 'demo-byl-video';
const HOST = '127.0.0.1:8186';
const SOURCE_PROJECT = 'boost-your-life-f6b3e';
const BUCKET = 'boost-your-life-f6b3e.firebasestorage.app';
const MAX_BYTES = 20 * 1024 * 1024;
const FIELDS = new Set(('id nom categorie categorie_utilisation groupe_musculaire objectifs muscles_secondaires articulations_solicitees articulations_sollicitees tendons_solicites tendons_sollicites ligaments_solicites ligaments_sollicites type niveau materiel position contraintes variantes consignes parametres_objectif mode_pro translations programmingTags nom_normalized family_key aliases repetitions temps_par_repetition').split(' '));
const hash = (v) => crypto.createHash('sha256').update(v).digest('hex');
function assertId(v) { if (typeof v !== 'string' || !/^[\p{L}\p{N} _.,()’'—–+-]{1,180}$/u.test(v)) throw Error('Unsafe catalogue identifier'); return v; }
function isPublic(v) { return !['pending','rejected','private'].includes(String(v.status || '').toLowerCase()) && v.visibility !== 'private' && v.isPrivate !== true; }
function clean(v) {
  if (typeof v === 'string') return /https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(v) ? undefined : v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'boolean' || v === null) return v;
  if (Array.isArray(v)) return v.map(clean).filter(x=>x!==undefined);
  if (v && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).filter(([k])=>!/(owner|email|token|createdBy|validatedBy|password|uid)/i.test(k)).map(([k,x])=>[k,clean(x)]).filter(([,x])=>x!==undefined));
  return undefined;
}
function sanitize(v) { return Object.fromEntries(Object.entries(v).filter(([k])=>FIELDS.has(k)).map(([k,x])=>[k,clean(x)]).filter(([,x])=>x!==undefined)); }
function guardDemo(env=process.env) { if(env.GCLOUD_PROJECT!==PROJECT || env.FIRESTORE_EMULATOR_HOST!==HOST) throw Error('Apply requires exact demo project and emulator'); }
function safeRoot(dir) {
  const absolute = path.resolve(dir); let cursor = path.parse(absolute).root;
  for(const part of absolute.slice(cursor.length).split(path.sep).filter(Boolean)){cursor=path.join(cursor,part);if(fs.existsSync(cursor)&&fs.lstatSync(cursor).isSymbolicLink())throw Error('Symlink forbidden');}
  return absolute;
}
function imageType(b) {
  if(b.length>MAX_BYTES)throw Error('Image size exceeded');
  if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';
  if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';
  if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp';
  throw Error('Unsupported image signature');
}
function allowedMedia(value) {
  const u=new URL(value); if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Unsafe media origin');
  const decoded=decodeURIComponent(u.pathname);
  const valid=u.hostname==='storage.googleapis.com'&&decoded.startsWith(`/${BUCKET}/Exercices/`) || u.hostname==='firebasestorage.googleapis.com'&&decoded.startsWith(`/v0/b/${BUCKET}/o/Exercices/`);
  if(!valid||decoded.split('/').includes('..'))throw Error('Media outside public exercise bucket');return u;
}
async function download(value, redirects=0) {
  const u=allowedMedia(value);const res=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(20000)});
  if([301,302,303,307,308].includes(res.status)){if(redirects>=3)throw Error('Redirect limit');return download(new URL(res.headers.get('location'),u).href,redirects+1);}
  if(!res.ok)throw Error(`Media HTTP ${res.status}`);
  if(!/^image\/(png|jpeg|webp)(;|$)/i.test(res.headers.get('content-type')||''))throw Error('Invalid image content type');
  if(Number(res.headers.get('content-length')||0)>MAX_BYTES)throw Error('Image size exceeded');
  const chunks=[];let size=0;for await(const chunk of res.body){size+=chunk.length;if(size>MAX_BYTES)throw Error('Image size exceeded');chunks.push(chunk);}const b=Buffer.concat(chunks);imageType(b);return b;
}
function sourceAdmin() {
  if(process.env.FIRESTORE_EMULATOR_HOST)throw Error('Source read must not use emulator environment');
  const admin=require('../backend/firebaseAdmin');
  if(!process.env.GOOGLE_APPLICATION_CREDENTIALS){const root=path.resolve(__dirname,'..');const file=[path.join(root,'boost-your-life-f6b3e-firebase-adminsdk-fbsvc-f200c38fb3.json'),path.join(root,'backend/serviceAccountKey.json')].find(p=>fs.existsSync(p));if(!file)throw Error('Existing SDK credentials unavailable');process.env.GOOGLE_APPLICATION_CREDENTIALS=file;}
  const app=admin.initializeApp({projectId:SOURCE_PROJECT,credential:admin.credential.applicationDefault()},'catalogue-read-only');
  return {app,db:require(require.resolve('firebase-admin/firestore',{paths:[path.resolve(__dirname,'../backend')]})).getFirestore(app)};
}
function sourceIdentity(collection, docId, raw) {
  return collection==='training' && raw.id==='T384' && docId==='Gainage_abdominal_lesté' ? `demo-T384-${hash(docId).slice(0,12)}` : assertId(raw.id || docId);
}
function mediaCandidates(raw, sex) {
  const values=(raw.media?.[sex]?.images||[]).map(x=>typeof x==='string'?{url:x}:x).concat({url:raw[`image_${sex}`]});
  const seen=new Set();return values.filter(x=>x?.url).map(x=>{
    const pathPhase=decodeURIComponent(String(x.url).split('?')[0]).match(/(?:^|[-_/])(depart|arrivee)\.(?:png|jpe?g|webp)$/i)?.[1]?.toLowerCase();
    const key=['depart','arrivee'].includes(x.key)?x.key:pathPhase;
    return {url:x.url,key};
  }).filter(x=>x.key&&!seen.has(x.url)&&seen.add(x.url));
}
async function headMd5(value, redirects=0) {
  const u=allowedMedia(value);const res=await fetch(u,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(20000)});
  if([301,302,303,307,308].includes(res.status)){if(redirects>=3)throw Error('Redirect limit');return headMd5(new URL(res.headers.get('location'),u).href,redirects+1);}
  if(!res.ok)throw Error('Source image metadata unavailable');
  const md5=(res.headers.get('x-goog-hash')||'').match(/(?:^|,\s*)md5=([^,]+)/)?.[1];
  if(!md5)throw Error('Source image checksum unavailable');return md5;
}
async function repairMediaKeys(stage) {
  const payload=verify(stage,true);const before=hash(JSON.stringify(payload));
  const proofFile=safeRoot(path.join(stage,'phase-repair-proof.json'));
  if(fs.existsSync(proofFile)) {const proof=JSON.parse(fs.readFileSync(proofFile,'utf8'));if(proof.before!==before)throw Error('Stale phase proof');const proofRows=new Map(proof.rows.map(r=>[`${r.collection}/${r.docId}`,r]));for(const row of payload.rows){const recorded=proofRows.get(`${row.collection}/${row.docId}`);for(const sex of ['homme','femme']){const image=row.data.media?.[sex]?.images?.[0],proven=recorded?.media?.[sex]?.images?.[0];if(image&&proven&&image.url===proven.url&&['depart','arrivee'].includes(proven.key))image.key=proven.key;}}}
  const source=new Map();const {app,db}=sourceAdmin();
  try{for(const collection of COLLECTIONS){const snap=await db.collection(collection).get();for(const doc of snap.docs){const raw=doc.data();if(isPublic(raw))source.set(`${collection}/${sourceIdentity(collection,doc.id,raw)}`,raw);}}}finally{await require('../backend/firebaseAdmin').deleteApp(app);}
  const checksums=new Map();for(const f of payload.files)checksums.set(f.file,crypto.createHash('md5').update(fs.readFileSync(safeRoot(path.join(stage,f.file)))).digest('base64'));
  const jobs=payload.rows.flatMap(row=>['homme','femme'].filter(sex=>row.data.media?.[sex]&&!['depart','arrivee'].includes(row.data.media[sex].images[0].key)).map(sex=>({row,sex})));let cursor=0,matched=0;const failures=[];const phases={};const cache=new Map();
  await Promise.all(Array.from({length:12},async()=>{while(cursor<jobs.length){const {row,sex}=jobs[cursor++];const image=row.data.media[sex].images[0];const md5=checksums.get(image.url.split('/').pop());let found=false;
    for(const candidate of mediaCandidates(source.get(`${row.collection}/${row.docId}`)||{},sex)){try{if(!cache.has(candidate.url))cache.set(candidate.url,headMd5(candidate.url));if(await cache.get(candidate.url)===md5){image.key=candidate.key;phases[candidate.key]=(phases[candidate.key]||0)+1;matched++;found=true;break;}}catch{ /* HEAD may not expose MD5. Compare actual bytes for this candidate only. */ }try{const bytes=await download(candidate.url);if(crypto.createHash('md5').update(bytes).digest('base64')===md5){image.key=candidate.key;phases[candidate.key]=(phases[candidate.key]||0)+1;matched++;found=true;break;}}catch{ /* Never guess a phase. */ }}if(!found)failures.push(`${row.collection}/${row.docId}/${sex}`);
  }}));
  if(failures.length){const proof={before,rows:payload.rows.map(row=>({collection:row.collection,docId:row.docId,media:row.data.media})),failures};fs.writeFileSync(safeRoot(path.join(stage,'phase-repair-proof.json')),JSON.stringify(proof));throw Error(`Unresolved source image phases: ${failures.join(', ')}; snapshot unchanged; matched proofs saved locally`);}
  const json=JSON.stringify(payload);fs.writeFileSync(safeRoot(path.join(stage,'catalogue.json')),json);verify(stage);
  console.log(JSON.stringify({mode:'repair-media-keys',matched,phases,sourceHeadRequests:cache.size,before,sha256:hash(json)}));
}
async function prepare(stage) {
  stage=safeRoot(stage);fs.mkdirSync(stage,{recursive:true});const {app,db}=sourceAdmin();const rows=[];let skipped=0;
  try {for(const collection of COLLECTIONS){const snap=await db.collection(collection).get();for(const doc of snap.docs){const raw=doc.data();if(!isPublic(raw)){skipped++;continue;}const data=sanitize(raw);if(!data.nom)continue;const images={};for(const sex of ['homme','femme']){images[sex]=mediaCandidates(raw,sex);}const docId=sourceIdentity(collection,doc.id,raw);data.id=docId;rows.push({collection,docId,data,images});}}}finally{await require('../backend/firebaseAdmin').deleteApp(app);}
  const identities=new Set();for(const row of rows){const key=`${row.collection}/${row.docId}`;if(identities.has(key))throw Error('Duplicate logical catalogue identifier');identities.add(key);}
  const files=new Map();let failures=0;let cursor=0;
  await Promise.all(Array.from({length:6},async()=>{while(cursor<rows.length){const row=rows[cursor++];row.data.media={};for(const sex of ['homme','femme']){for(const candidate of row.images[sex]){try{const bytes=await download(candidate.url);const sha=hash(bytes),file=`${sha}.${imageType(bytes)}`;const target=safeRoot(path.join(stage,file));if(!files.has(file)){fs.writeFileSync(target,bytes);files.set(file,{file,sha256:sha,bytes:bytes.length});}const local=`http://127.0.0.1:5180/demo-catalogue/${file}`;row.data.media[sex]={images:[{url:local,key:candidate.key} ]};row.data[`image_${sex}`]=local;break;}catch{ /* Missing source image remains explicit in summary; never fake a match. */ }}if(!row.data.media[sex])failures++;}delete row.images;}}));
  const payload={version:1,project:PROJECT,host:HOST,rows,files:[...files.values()]};const json=JSON.stringify(payload);fs.writeFileSync(safeRoot(path.join(stage,'catalogue.json')),json);
  const report={mode:'dry-run',documents:rows.length,excluded:skipped,images:files.size,missingSexImages:failures,documentsWithImage:rows.filter(r=>Object.keys(r.data.media).length).length,bytes:[...files.values()].reduce((s,x)=>s+x.bytes,0),sha256:hash(json)};
  console.log(JSON.stringify(report,null,2));return report;
}
function verify(stage, allowLegacyPrimary=false) {
  stage=safeRoot(stage);const payload=JSON.parse(fs.readFileSync(safeRoot(path.join(stage,'catalogue.json')),'utf8'));
  if(payload.version!==1||payload.project!==PROJECT||payload.host!==HOST)throw Error('Invalid manifest destination');
  const names=new Set();for(const f of payload.files){if(!/^[a-f0-9]{64}\.(png|jpg|webp)$/.test(f.file))throw Error('Unsafe manifest filename');const full=safeRoot(path.join(stage,f.file));const b=fs.readFileSync(full);if(hash(b)!==f.sha256||b.length!==f.bytes||`${f.sha256}.${imageType(b)}`!==f.file)throw Error('Media integrity mismatch');names.add(f.file);}
  const identities=new Set();for(const row of payload.rows){const identity=`${row.collection}/${row.docId}`;if(identities.has(identity))throw Error('Duplicate manifest identifier');identities.add(identity);if(!COLLECTIONS.includes(row.collection))throw Error('Collection outside allowlist');assertId(row.docId);if(row.data.id!==row.docId)throw Error('Catalogue identity mismatch');for(const k of Object.keys(row.data))if(!FIELDS.has(k)&&!['media','image_homme','image_femme'].includes(k))throw Error('Unexpected data field');const metadata={...row.data};delete metadata.media;delete metadata.image_homme;delete metadata.image_femme;if(JSON.stringify(sanitize(metadata))!==JSON.stringify(metadata))throw Error('Unsafe catalogue metadata');if(!row.data.media || Object.keys(row.data.media).some(k=>!['homme','femme'].includes(k)))throw Error('Unexpected media structure');for(const sex of ['homme','femme']){const url=row.data[`image_${sex}`];const key=row.data.media[sex]?.images?.[0]?.key;if(url&&!['depart','arrivee',...(allowLegacyPrimary?[`${sex}-primary`]:[])].includes(key))throw Error('Unknown source image phase');const expected=url?{images:[{url,key}]}:undefined;if(JSON.stringify(row.data.media[sex])!==JSON.stringify(expected))throw Error('Unexpected media fields');if(url){if(!url.startsWith('http://127.0.0.1:5180/demo-catalogue/'))throw Error('Invalid local media origin');const file=url.replace('http://127.0.0.1:5180/demo-catalogue/','');if(!names.has(file)||row.data.media?.[sex]?.images?.[0]?.url!==url)throw Error('Invalid local media reference');}}}
  return payload;
}
function preserveLocalImages(current, webRoot) {
  const preserved={media:{}};
  for(const sex of ['homme','femme']) {
    const images=current?.media?.[sex]?.images;
    if(!Array.isArray(images)||!images.length)continue;
    const valid=[];
    for(const entry of images) {
      const url=typeof entry==='string'?entry:entry?.url;
      if(typeof url!=='string'||!url.startsWith('http://127.0.0.1:5180/demo-exercises/'))return null;
      const relative=url.slice('http://127.0.0.1:5180/'.length);
      if(!/^demo-exercises\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/.test(relative))return null;
      try{imageType(fs.readFileSync(safeRoot(path.join(webRoot,'public',relative))));}catch{return null;}
      valid.push({url,key:typeof entry.key==='string'&&/^[A-Za-z0-9_-]+$/.test(entry.key)?entry.key:`${sex}-primary`});
    }
    preserved.media[sex]={images:valid};preserved[`image_${sex}`]=valid[0].url;
  }
  return Object.keys(preserved.media).length?preserved:null;
}
async function apply(stage,webRoot) {
  guardDemo(); const payload=verify(stage);webRoot=safeRoot(webRoot);
  // Only an already-running isolated demo snapshot is accepted.
  if(!/^byl-video-[A-Za-z0-9]+$/.test(path.basename(webRoot))||!fs.existsSync(path.join(webRoot,'public')))throw Error('Invalid live demo snapshot');
  const dest=safeRoot(path.join(webRoot,'public','demo-catalogue'));fs.mkdirSync(dest,{recursive:true});for(const f of payload.files)fs.copyFileSync(path.join(stage,f.file),safeRoot(path.join(dest,f.file)));
  const admin=require('../backend/firebaseAdmin');const app=admin.initializeApp({projectId:PROJECT},'catalogue-demo-only');const db=require(require.resolve('firebase-admin/firestore',{paths:[path.resolve(__dirname,'../backend')]})).getFirestore(app);
  try{const existing=new Map();for(const collection of COLLECTIONS){const snap=await db.collection(collection).get();for(const doc of snap.docs)existing.set(`${collection}/${doc.id}`,doc.data());}for(let i=0;i<payload.rows.length;i+=200){const batch=db.batch();for(const row of payload.rows.slice(i,i+200)){const preserved=preserveLocalImages(existing.get(`${row.collection}/${row.docId}`),webRoot);batch.set(db.collection(row.collection).doc(row.docId),preserved?{...row.data,...preserved,media:{...row.data.media,...preserved.media}}:row.data);}await batch.commit();}}finally{await require('../backend/firebaseAdmin').deleteApp(app);}
  const report={mode:'apply',documents:payload.rows.length,images:payload.files.length,project:PROJECT,host:HOST};console.log(JSON.stringify(report));return report;
}
if(require.main===module){const args=process.argv.slice(2);const stage=args.find(x=>x.startsWith('--stage='))?.slice(8);const webRoot=args.find(x=>x.startsWith('--web-root='))?.slice(11);if(!stage)throw Error('Explicit --stage required');const run=args.includes('--apply')?apply(stage,webRoot||''):args.includes('--repair-media-keys')?repairMediaKeys(stage):prepare(stage);run.catch(e=>{console.error('Catalogue operation failed:',e.code||e.message);process.exitCode=1;});}
module.exports={apply,mediaCandidates,preserveLocalImages,guardDemo,isPublic,sanitize,safeRoot,imageType,allowedMedia,verify};
