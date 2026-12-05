// D5 v1: verified local emulator checkpoint; never connects to production.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {safeRoot}=require('./importCoachVideoDemoCatalogue.cjs');
const PROJECT='demo-byl-video';
const RECORD='byl-resume.json';
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function snapshotPath(value) {
  const dir=safeRoot(value);
  if(!/^byl-video-[A-Za-z0-9]+$/.test(path.basename(dir)))throw Error('Invalid demo snapshot directory');
  const config=fs.readFileSync(safeRoot(path.join(dir,'src/firebaseConfig.js')),'utf8');
  if(!config.includes("projectId:'demo-byl-video'")||!config.includes("connectFirestoreEmulator(db,'127.0.0.1',8186)")||!config.includes("connectAuthEmulator(auth,'http://127.0.0.1:9196'"))throw Error('Snapshot is not bound to the exact demo emulators');
  return dir;
}
function inside(root,relative) {
  if(typeof relative!=='string'||path.isAbsolute(relative)||relative.split(/[\\/]/).includes('..'))throw Error('Unsafe export path');
  const full=safeRoot(path.join(root,relative));if(!full.startsWith(root+path.sep))throw Error('Export path escaped');return full;
}
function inventory(dir) {
  const files=[];
  function walk(current){for(const name of fs.readdirSync(current).sort()){const full=safeRoot(path.join(current,name));const relative=path.relative(dir,full);if(relative===RECORD)continue;const stat=fs.lstatSync(full);if(stat.isDirectory())walk(full);else if(stat.isFile()){const bytes=fs.readFileSync(full);files.push({file:relative,bytes:bytes.length,sha256:sha(bytes)});}else throw Error('Unsupported export entry');}}
  walk(dir);return files;
}
function inspectExport(value) {
  const dir=safeRoot(value);const metadata=JSON.parse(fs.readFileSync(inside(dir,'firebase-export-metadata.json'),'utf8'));
  if(!metadata.firestore?.path||!metadata.firestore?.metadata_file||!metadata.auth?.path)throw Error('Both Firestore and Auth exports are required');
  const firestoreDir=inside(dir,metadata.firestore.path),authDir=inside(dir,metadata.auth.path);
  if(!fs.statSync(firestoreDir).isDirectory()||!fs.statSync(authDir).isDirectory())throw Error('Missing export directories');
  if(!fs.statSync(inside(dir,metadata.firestore.metadata_file)).size)throw Error('Empty Firestore metadata');
  const accounts=JSON.parse(fs.readFileSync(inside(dir,path.join(metadata.auth.path,'accounts.json')),'utf8'));
  const users=Array.isArray(accounts)?accounts:accounts.users;
  if(!Array.isArray(users)||!users.some(user=>user.localId==='video-coach'))throw Error('Demo coach missing from Auth export');
  const files=inventory(dir);if(!files.some(file=>file.file.startsWith(metadata.firestore.path+path.sep)&&file.bytes>0&&file.file!==metadata.firestore.metadata_file))throw Error('Empty Firestore export');
  return {dir,files,accountCount:users.length};
}
async function prepareResume(exportDir,snapshot) {
  const checked=inspectExport(exportDir);snapshot=snapshotPath(snapshot);
  const status=await (await fetch('http://127.0.0.1:5180/__demo/status',{redirect:'error',signal:AbortSignal.timeout(10000)})).json();
  if(status.project!==PROJECT||status.localOnly!==true||status.ports?.firestore!==8186||status.ports?.auth!==9196)throw Error('Unexpected live demo identity');
  const fixture=await (await fetch('http://127.0.0.1:5180/__demo/session',{redirect:'error',signal:AbortSignal.timeout(10000)})).json();
  if(fixture.uid!=='video-coach'||typeof fixture.email!=='string'||typeof fixture.password!=='string'||!fixture.summary)throw Error('Invalid demo session fixture');
  const record={version:1,project:PROJECT,snapshot,files:checked.files,accountCount:checked.accountCount,fixture};
  fs.writeFileSync(inside(checked.dir,RECORD),JSON.stringify(record),{mode:0o600});
  return {verified:true,files:checked.files.length,accountCount:checked.accountCount,sha256:sha(JSON.stringify(checked.files))};
}
function verifyResume(exportDir,snapshot) {
  const checked=inspectExport(exportDir);snapshot=snapshotPath(snapshot);
  const record=JSON.parse(fs.readFileSync(inside(checked.dir,RECORD),'utf8'));
  if(record.version!==1||record.project!==PROJECT||record.snapshot!==snapshot||record.fixture?.uid!=='video-coach'||typeof record.fixture?.password!=='string'||!record.fixture?.summary)throw Error('Invalid resume checkpoint identity');
  if(JSON.stringify(record.files)!==JSON.stringify(checked.files)||record.accountCount!==checked.accountCount)throw Error('Export changed after checkpoint verification');
  return {exportDir:checked.dir,snapshot,fixture:record.fixture};
}
if(require.main===module){const args=process.argv.slice(2);const value=name=>args.find(a=>a.startsWith(name+'='))?.slice(name.length+1);if(!args.includes('--prepare')||!value('--export')||!value('--snapshot'))throw Error('Use --prepare --export=<local-export> --snapshot=<existing-demo>');prepareResume(value('--export'),value('--snapshot')).then(result=>console.log(JSON.stringify(result))).catch(error=>{console.error(error.message);process.exitCode=1;});}
module.exports={prepareResume,verifyResume,inspectExport,snapshotPath};
