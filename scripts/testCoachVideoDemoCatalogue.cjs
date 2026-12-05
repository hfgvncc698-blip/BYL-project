const assert=require('node:assert/strict');
const {guardDemo,isPublic,sanitize,allowedMedia,imageType,safeRoot}=require('./importCoachVideoDemoCatalogue.cjs');
assert.throws(()=>guardDemo({GCLOUD_PROJECT:'boost-your-life-f6b3e',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8186'}));
assert.throws(()=>guardDemo({GCLOUD_PROJECT:'demo-byl-video',FIRESTORE_EMULATOR_HOST:'localhost:8186'}));
guardDemo({GCLOUD_PROJECT:'demo-byl-video',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8186'});
for(const x of [{status:'pending'},{status:'rejected'},{visibility:'private'},{isPrivate:true}])assert.equal(isPublic(x),false);
assert.equal(isPublic({status:'validated'}),true);
assert.deepEqual(sanitize({nom:'Squat',owner:'private',createdBy:'private',translations:{fr:{nom:'Squat',token:'secret'}},image_homme:'https://remote/image.png',consignes:{posture:'https://remote/private',mouvement:'Descendre'}}),{nom:'Squat',translations:{fr:{nom:'Squat'}},consignes:{mouvement:'Descendre'}});
for(const url of ['http://storage.googleapis.com/a','https://example.com/image.png','https://storage.googleapis.com/other/Exercices/image.png','https://firebasestorage.googleapis.com/v0/b/other/o/Exercices%2Fimage.png'])assert.throws(()=>allowedMedia(url));
allowedMedia('https://storage.googleapis.com/boost-your-life-f6b3e.firebasestorage.app/Exercices/T001/homme-depart.png');
assert.equal(imageType(Buffer.from([137,80,78,71,13,10,26,10])),'png');assert.throws(()=>imageType(Buffer.from('<html>')));
assert.throws(()=>safeRoot('/tmp'));// macOS /tmp symlink must be rejected; use /private/tmp.
console.log('PASS demo guards, source filtering, whitelist sanitation, media origin/signature, symlink rejection');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {verify}=require('./importCoachVideoDemoCatalogue.cjs');
const dir=fs.mkdtempSync('/private/tmp/byl-catalogue-test-');
try {
 const bytes=Buffer.from([137,80,78,71,13,10,26,10]);const sha=crypto.createHash('sha256').update(bytes).digest('hex');const file=sha+'.png';fs.writeFileSync(path.join(dir,file),bytes);
 const url='http://127.0.0.1:5180/demo-catalogue/'+file;
 const base={version:1,project:'demo-byl-video',host:'127.0.0.1:8186',rows:[{collection:'training',docId:'T001',data:{id:'T001',nom:'Squat',image_homme:url,media:{homme:{images:[{url,key:'depart'}]}}}}],files:[{file,sha256:sha,bytes:bytes.length}]};
 const write=x=>fs.writeFileSync(path.join(dir,'catalogue.json'),JSON.stringify(x));
 write(base);assert.equal(verify(dir).rows.length,1);
 for(const mutate of [x=>x.rows[0].data.media.homme.images.push({url:'https://example.com/image.png'}),x=>delete x.rows[0].data.image_homme,x=>x.rows.push(x.rows[0]),x=>x.rows[0].collection='users',x=>x.rows[0].data.createdBy='private',x=>{x.rows[0].data.image_homme=file;x.rows[0].data.media.homme.images[0].url=file;}]){const x=structuredClone(base);mutate(x);write(x);assert.throws(()=>verify(dir));}
 write(base);fs.unlinkSync(path.join(dir,file));fs.symlinkSync('/etc/hosts',path.join(dir,file));assert.throws(()=>verify(dir));
 console.log('PASS valid snapshot and rejection of media extras, missing pair, duplicate IDs, foreign collection, owner, relative URL and symlink');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
const {preserveLocalImages}=require('./importCoachVideoDemoCatalogue.cjs');
const web=fs.mkdtempSync('/private/tmp/byl-catalogue-web-');
try {
 const folder=path.join(web,'public/demo-exercises/T001');fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'homme-depart.png'),Buffer.from([137,80,78,71,13,10,26,10]));fs.writeFileSync(path.join(folder,'homme-arrivee.png'),Buffer.from([137,80,78,71,13,10,26,10]));
 const current={media:{homme:{images:['depart','arrivee'].map(phase=>({url:`http://127.0.0.1:5180/demo-exercises/T001/homme-${phase}.png`,key:`homme-${phase}`}))}}};
 assert.equal(preserveLocalImages(current,web).media.homme.images.length,2);
 const bad=structuredClone(current);bad.media.homme.images[1].url='https://example.com/image.png';assert.equal(preserveLocalImages(bad,web),null);
 fs.unlinkSync(path.join(folder,'homme-arrivee.png'));fs.symlinkSync('/etc/hosts',path.join(folder,'homme-arrivee.png'));assert.equal(preserveLocalImages(current,web),null);
 console.log('PASS existing local phase images preserved; external URLs and symlinks rejected');
}finally{fs.rmSync(web,{recursive:true,force:true});}
// ExerciseCard is the real consumer: a generic "primary" key is invisible there.
const vm=require('node:vm');
const cardSource=fs.readFileSync(path.join(__dirname,'../src/components/ExerciseCard.jsx'),'utf8');
const consumerHelpers=cardSource.slice(cardSource.indexOf('const safeArr ='),cardSource.indexOf('const tryResolveFromStorage ='));
const consumerCode=cardSource.slice(cardSource.indexOf('const buildGenderOrderedMedia ='),cardSource.indexOf('/* ================= visual subcomponents'));
const buildMedia=vm.runInNewContext(consumerHelpers+'\n'+consumerCode+'\nbuildGenderOrderedMedia');
const {mediaCandidates}=require('./importCoachVideoDemoCatalogue.cjs');
assert.equal(mediaCandidates({media:{homme:{images:[{url:'https://example.com/image.png',key:'arrivee'}]}}},'homme')[0].key,'arrivee');
assert.equal(mediaCandidates({image_homme:'https://example.com/homme-depart.png'},'homme')[0].key,'depart');
assert.equal(mediaCandidates({image_homme:'https://example.com/unknown.png'},'homme').length,0);
const exercise={media:{homme:{images:[{url:'http://127.0.0.1:5180/demo-catalogue/test.png',key:'depart'}]}}};
assert.equal(buildMedia(exercise,'homme').depart[0],exercise.media.homme.images[0].url);
exercise.media.homme.images[0].key='primary';assert.equal(buildMedia(exercise,'homme').depart[0],'');
const stageArg=process.argv.find(x=>x.startsWith('--stage='));
if(stageArg){const payload=verify(stageArg.slice(8));let shown=0;for(const row of payload.rows){if(!Object.keys(row.data.media).length)continue;for(const sex of ['homme','femme']){const media=buildMedia(row.data,sex);assert.ok([...media.depart,...media.arrivee].some(Boolean),`Invisible image ${row.collection}/${row.docId}/${sex}`);}shown++;}console.log(`PASS real ExerciseCard consumer: ${shown} staged exercises visible for both gender preferences`);}
console.log('PASS real ExerciseCard phase contract and source phase preservation');
