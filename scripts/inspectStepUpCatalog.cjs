const fs = require('node:fs');
const path = require('node:path');
const bm = require('node:buffer');
if (!bm.SlowBuffer) bm.SlowBuffer = bm.Buffer;
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const root = path.resolve(__dirname, '..');
const keyPath = [path.join(root,'boost-your-life-f6b3e-firebase-adminsdk-fbsvc-f200c38fb3.json'),path.join(root,'backend/serviceAccountKey.json')].find(p=>fs.existsSync(p));
if(!keyPath) throw Error('Identifiants administrateur locaux indisponibles');
const key = JSON.parse(fs.readFileSync(keyPath,'utf8'));
if(key.project_id!=='boost-your-life-f6b3e')throw Error('Projet inattendu');
initializeApp({credential:cert(key)});
const db=getFirestore();
(async()=>{
 const results=[];
 for(const prefix of ['Step','step','Montée','Montee','Cable Step','Cable step']) {
  const snap=await db.collection('training').orderBy('nom').startAt(prefix).endAt(prefix+'\uf8ff').limit(30).get();
  if(snap.size===30)throw Error('Résultat tronqué: '+prefix);
  for(const doc of snap.docs) if(!results.some(x=>x.docId===doc.id)) {
   const d=doc.data();results.push({docId:doc.id,id:d.id,nom:d.nom,categorie:d.categorie,niveau:d.niveau,materiel:d.materiel,groupe_musculaire:d.groupe_musculaire,variantes:d.variantes,status:d.status,translations:Object.keys(d.translations||{})});
  }
 }
 fs.writeFileSync(path.join(root,'docs/agents/stepup-menu-2026-11-27/catalog-before.json'),JSON.stringify(results,null,2));
 console.log(JSON.stringify(results,null,2));
})().finally(()=>db.terminate());
