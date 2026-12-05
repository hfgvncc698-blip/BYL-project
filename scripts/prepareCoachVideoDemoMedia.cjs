// Copies only explicitly selected local exercise photographs; no network or Firebase.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const stage=path.join(root,'docs/agents/coach-video-demo-2026-12-01/media');
const safeId=value=>typeof value==='string' && /^[a-zA-Z0-9_-]+$/.test(value);
const safeFile=value=>typeof value==='string' && /^[a-zA-Z0-9_.-]+\.(?:png|jpe?g|webp)$/i.test(value) && !value.includes('..');
const within=(base,target)=>target.startsWith(base+path.sep);
function assertDestination(base,destination){
 assert(within(base,destination),'Destination escaped staging');
 let cursor=destination;
 while(cursor!==base){
  if(fs.existsSync(cursor))assert(!fs.lstatSync(cursor).isSymbolicLink(),'Symlink destination rejected');
  cursor=path.dirname(cursor);
 }
 assert(!fs.existsSync(base)||!fs.lstatSync(base).isSymbolicLink(),'Symlink staging rejected');
}
function prepare({apply=false}={}){
 const entries=require('./seedCoachVideoDemo.cjs').buildMediaManifest();
 const downloads=fs.realpathSync(path.join(os.homedir(),'Downloads'));
 const seen=new Map(),output=[];
 for(const row of entries){
  assert(safeId(row.exerciseId)&&safeFile(row.filename),'Unsafe media identifier');
  const source=fs.realpathSync(row.sourcePath);
  assert(within(downloads,source),'Source escaped Downloads');
  assert(fs.statSync(source).isFile(),'Media must be a regular file');
  const bytes=fs.readFileSync(source);assert(bytes.length>0&&bytes.length<=20*1024*1024,'Invalid media size');
  const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  const webp=bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
  assert(png||jpeg||webp,'Not a supported image');
  const extension=path.extname(row.filename).toLowerCase();
  assert((png&&extension==='.png')||(jpeg&&['.jpg','.jpeg'].includes(extension))||(webp&&extension==='.webp'),'Image extension/type mismatch');
  const relative=`${row.exerciseId}/${row.filename}`,sha256=crypto.createHash('sha256').update(bytes).digest('hex');
  assert(!seen.has(relative)||seen.get(relative)===source,'Media destination collision');
  if(seen.has(relative))continue;seen.set(relative,source);
  const destination=path.join(stage,row.exerciseId,row.filename);assertDestination(stage,destination);
  output.push({exerciseId:row.exerciseId,collection:row.collection,nom:row.nom,file:relative,url:`/demo-exercises/${relative}`,bytes:bytes.length,sha256});
 }
 if(apply){
  fs.mkdirSync(stage,{recursive:true});assert.equal(fs.realpathSync(stage),stage,'Staging ancestors must not be symlinks');
  for(const item of output){const destination=path.join(stage,item.file);assertDestination(stage,destination);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(seen.get(item.file),destination);}
  assertDestination(stage,path.join(stage,'manifest.json'));
  fs.writeFileSync(path.join(stage,'manifest.json'),JSON.stringify({version:1,media:output},null,2)+'\n');
 }
 return {dryRun:!apply,exercises:new Set(output.map(row=>row.exerciseId)).size,images:output.length,bytes:output.reduce((sum,row)=>sum+row.bytes,0)};
}
module.exports={prepare,safeId,safeFile,assertDestination};
if(require.main===module)try{console.log(JSON.stringify(prepare({apply:process.argv.includes('--apply')}),null,2));}catch(error){console.error(error.message);process.exitCode=1;}
