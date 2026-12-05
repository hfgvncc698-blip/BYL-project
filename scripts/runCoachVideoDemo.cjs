// Local video demo only. Never imports backend/app.js or any .env file.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const project = 'demo-byl-video';
const ports = { web: 5180, firestore: 8186, auth: 9196, hub: 4416, logging: 4516 };
// Only local bookkeeping endpoints may bypass the external-payment deny rule.
function externalDemoActionBlocked(method, requestPath, body = {}) {
  if (method === 'GET' && requestPath === '/clubs/payment-dues') return false;
  if (method === 'POST' && /^\/clubs\/client-administration\/[a-zA-Z0-9_-]+\/payment-checks\/[a-zA-Z0-9_-]+$/.test(requestPath)) {
    return !(['paid', 'partial'].includes(body.status) || body.status === 'unpaid' && body.sendReminder === false);
  }
  return /payment|stripe|send.*mail|invitation|password-reset|email-change|welcome-retry|activation-complete|firebase-email-event/i.test(requestPath);
}
async function child() {
  assert.equal(process.env.GCLOUD_PROJECT, project);
  assert.equal(process.env.GOOGLE_CLOUD_PROJECT, project);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, `127.0.0.1:${ports.firestore}`);
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, `127.0.0.1:${ports.auth}`);
  const temp = process.env.BYL_VIDEO_DIR;
  assert(temp && fs.realpathSync(temp).startsWith(fs.realpathSync(os.tmpdir()) + path.sep));
  // Block outbound sockets before loading application routes (SMTP, external APIs,
  // Storage, and metadata credential endpoints cannot be reached).
  const net = require('node:net');
  const originalConnect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args) {
    // Node's HTTP Agent can pass its pre-normalized [options, callback]
    // tuple as the sole argument, whereas direct callers pass options/port.
    const normalized = Array.isArray(args[0]) ? args[0][0] : net._normalizeArgs(args)[0];
    const host = normalized.host || 'localhost';
    // HTTP agent options may retain their request path alongside a TCP port;
    // only a path without a port denotes a Unix socket connection.
    const port = Number(normalized.port);
    if ((!port && normalized.path) || !['127.0.0.1', 'localhost', '::1'].includes(host) || ![ports.web,ports.firestore,ports.auth].includes(port)) {
      throw new Error(`demo-external-network-blocked host=${String(host).replace(/[^a-zA-Z0-9.:[\]-]/g,'?')} port=${Number.isFinite(port)?port:'missing'} pathPresent=${Boolean(normalized.path)}`);
    }
    return originalConnect.apply(this, args);
  };
  const admin = require(path.join(temp, 'backend/firebaseAdmin.js'));
  admin.initializeApp({ projectId: project });
  const resume = process.env.BYL_VIDEO_RESUME_EXPORT ? require('./coachVideoDemoResume.cjs').verifyResume(process.env.BYL_VIDEO_RESUME_EXPORT, fs.realpathSync(temp)) : null;
  const fixture = resume ? resume.fixture : await require(path.join(root, 'scripts/seedCoachVideoDemo.cjs')).seed(admin.firestore(), admin);
  const catalogueStage = path.join(root, 'demo-catalogue.local');
  if (!resume && fs.existsSync(catalogueStage)) {
    // Offline verified snapshot only; never reads source credentials or production.
    const catalogue = await require('./importCoachVideoDemoCatalogue.cjs').apply(catalogueStage, fs.realpathSync(temp));
    fixture.summary.exerciseDefinitions = catalogue.documents;
  }
  const express = require(path.join(root, 'backend/node_modules/express'));
  const app = express();
  app.use((req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' http://127.0.0.1:8186 http://127.0.0.1:9196 ws://127.0.0.1:5180; frame-src 'none'; form-action 'self'; base-uri 'self'");
    next();
  });
  app.use(express.json({limit:'1mb'}));
  app.get('/__demo/session', (_req, res) => res.json(fixture));
  app.get('/__demo/status', (_req, res) => res.json({ project, ports, summary: fixture.summary, localOnly: true }));
  // Explicit unavailable responses, never simulated successful external actions.
  app.use('/api', (req, res, next) => {
    if (externalDemoActionBlocked(req.method, req.path, req.body)) return res.status(503).json({ error: 'demo-external-action-unavailable' });
    next();
  });
  for (const [prefix, file] of [['programs','coachProgramRead'],['programs','programs'],['clubs','clubs'],['coach-sessions','coachSessions'],['coach-offers','coachOffers'],['messaging','messaging'],['program-drafts','programDrafts'],['cache-migration','cacheMigration'],['client-profile','clientProfile']]) app.use('/api/' + prefix, require(path.join(temp, 'backend/routes/' + file + '.js')));
  app.use('/api', (_req, res) => res.status(503).json({ error: 'demo-route-unavailable' }));
  const vite = await (await import('vite')).createServer({ root: temp, configFile: false, envDir: false, server: { host: '127.0.0.1', port: ports.web, strictPort: true, fs: { allow: [temp, fs.realpathSync(temp), fs.realpathSync(path.join(root,'node_modules'))], deny: ['**/.env*','**/*credential*','**/*serviceAccount*','**/*service-account*','**/.git/**','**/.codex/**','**/*.pem','**/*.key'] } }, plugins: [{ name: 'local-demo-api', configureServer(server) { server.middlewares.use(app); } }] });
  await vite.listen();
  console.log(`DEMO_READY http://127.0.0.1:${ports.web}/coach-dashboard project=${project}`);
  const stop = async () => { await vite.close(); await admin.app().delete(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
function snapshot() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'byl-video-'));
  for (const folder of ['src','public']) fs.cpSync(path.join(root,folder),path.join(temp,folder),{recursive:true,filter:source=>{
    const relative=path.relative(path.join(root,folder),source);
    if(relative.split(path.sep).some(segment=>segment.startsWith('.')) || /credential|service.?account|secret/i.test(relative)) return false;
    return fs.statSync(source).isDirectory() || /\.(jsx?|mjs|css|json|png|jpe?g|svg|webp|ico|mp4|wav|mp3|ttf|woff2?|webmanifest)$/.test(source);
  }});
  fs.cpSync(path.join(root,'backend'),path.join(temp,'backend'),{recursive:true,filter:source => {
    const relative=path.relative(path.join(root,'backend'),source);
    if (/credential|service.?account|secret/i.test(relative) || relative.split(path.sep).some(segment=>segment.startsWith('.') || segment==='node_modules')) return false;
    return fs.statSync(source).isDirectory() || /\.[cm]?js$/.test(source) || ['clubCurrencies.json','clubCurrencyDigits.json'].includes(path.basename(source));
  }});
  fs.symlinkSync(path.join(root,'node_modules'),path.join(temp,'node_modules'));
  fs.symlinkSync(path.join(root,'backend/node_modules'),path.join(temp,'backend/node_modules'));
  fs.writeFileSync(path.join(temp,'backend/package.json'),JSON.stringify({type:'commonjs'}));
  fs.writeFileSync(path.join(temp,'package.json'),JSON.stringify({type:'module'}));
  let firebase=fs.readFileSync(path.join(temp,'src/firebaseConfig.js'),'utf8');
  assert(/const firebaseConfig = \{[\s\S]*?\n\};/.test(firebase),'Firebase configuration anchor changed');
  firebase=firebase.replace(/const firebaseConfig = \{[\s\S]*?\n\};/,`const firebaseConfig = {apiKey:'demo',projectId:'${project}',authDomain:'localhost',appId:'demo',storageBucket:'${project}.invalid'};`);
  firebase='import {connectAuthEmulator} from "firebase/auth";\nimport {connectFirestoreEmulator} from "firebase/firestore";\n'+firebase;
  assert(firebase.includes('export const auth = getAuth(app);'));
  firebase=firebase.replace('export const auth = getAuth(app);',`export const auth = getAuth(app);\nconnectAuthEmulator(auth,'http://127.0.0.1:${ports.auth}',{disableWarnings:true});\nconnectFirestoreEmulator(db,'127.0.0.1',${ports.firestore});`);
  fs.writeFileSync(path.join(temp,'src/firebaseConfig.js'),firebase);
  fs.writeFileSync(path.join(temp,'index.html'),'<html lang="fr"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>BYL — Démonstration</title></head><body><div id="root"></div><script type="module" src="/entry.jsx"></script></body></html>');
  fs.writeFileSync(path.join(temp,'entry.jsx'),`import {localSessionStorage} from './src/utils/privateStorage.js';localSessionStorage.setItem('BYL_LOCATION_ENABLED_V1','false');import {auth} from './src/firebaseConfig';import {signInWithEmailAndPassword} from 'firebase/auth';await auth.authStateReady();if(!auth.currentUser){const fixture=await(await fetch('/__demo/session')).json();await signInWithEmailAndPassword(auth,fixture.email,fixture.password);}if(location.pathname==='/')history.replaceState({},'','/coach-dashboard');await import('./src/main.jsx');`);
  const mediaStage=path.join(root,'docs/agents/coach-video-demo-2026-12-01/media');
  const mediaManifest=path.join(mediaStage,'manifest.json');
  if(fs.existsSync(mediaManifest)){
    const {safeId,safeFile,assertDestination}=require('./prepareCoachVideoDemoMedia.cjs');
    const realStage=fs.realpathSync(mediaStage);
    for(const entry of JSON.parse(fs.readFileSync(mediaManifest,'utf8')).media){
      const parts=String(entry.file).split('/');
      assert(parts.length===2&&safeId(parts[0])&&safeFile(parts[1]),'Unsafe staged media path');
      const source=fs.realpathSync(path.join(realStage,...parts));
      assert(source.startsWith(realStage+path.sep),'Staged media escaped directory');
      const bytes=fs.readFileSync(source);
      assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),entry.sha256,'Staged media checksum changed');
      const destination=path.join(temp,'public/demo-exercises',...parts);
      assertDestination(path.join(temp,'public'),destination);
      fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,bytes);
    }
  }
  copyGenerationCatalogues(temp);
  fs.copyFileSync(path.join(root,'firestore.rules'),path.join(temp,'firestore.rules'));
  fs.writeFileSync(path.join(temp,'firebase.json'),JSON.stringify({firestore:{rules:'firestore.rules'},emulators:{auth:{host:'127.0.0.1',port:ports.auth},firestore:{host:'127.0.0.1',port:ports.firestore},hub:{host:'127.0.0.1',port:ports.hub},logging:{host:'127.0.0.1',port:ports.logging},ui:{enabled:false},singleProjectMode:true}}));
  return temp;
}
function copyGenerationCatalogues(temp) {
  for(const name of ['training.json','warmup.json','cooldown.json','ergometre.json']) {
    const {safeRoot}=require('./importCoachVideoDemoCatalogue.cjs');
    const source=safeRoot(path.join(root,name));JSON.parse(fs.readFileSync(source,'utf8'));fs.copyFileSync(source,safeRoot(path.join(fs.realpathSync(temp),name)));
  }
}
async function main() {
  if (process.argv.includes('--child')) return child();
  if (!process.argv.includes('--start')) { console.log(JSON.stringify({dryRun:true,project,ports,command:'node scripts/runCoachVideoDemo.cjs --start',note:'Starts isolated emulators and a persistent local server. Ctrl+C stops it; no application files are changed.'},null,2)); return; }
  const resumeArg=process.argv.find(arg=>arg.startsWith('--resume='));
  const snapshotArg=process.argv.find(arg=>arg.startsWith('--snapshot='));
  if(Boolean(resumeArg)!==Boolean(snapshotArg))throw Error('Resume requires both export and existing snapshot');
  const resume=resumeArg?require('./coachVideoDemoResume.cjs').verifyResume(resumeArg.slice(9),snapshotArg.slice(11)):null;
  const temp=resume?resume.snapshot:snapshot();
  if(resume)copyGenerationCatalogues(temp);
  const emulatorCache=path.join(os.homedir(),'.cache/firebase/emulators');
  const isolatedCache=path.join(temp,'.cache/firebase/emulators');
  fs.mkdirSync(isolatedCache,{recursive:true});
  if(fs.existsSync(emulatorCache)) for(const file of fs.readdirSync(emulatorCache).filter(name=>/^cloud-firestore-emulator-.*\.jar$/.test(name))) fs.copyFileSync(path.join(emulatorCache,file),path.join(isolatedCache,file));
  const javaBin="/opt/homebrew/opt/openjdk@21/bin";
  const env={PATH:(fs.existsSync(path.join(javaBin,"java"))?javaBin+path.delimiter:"")+process.env.PATH,HOME:temp,TMPDIR:os.tmpdir(),TZ:'Europe/Paris',GCLOUD_PROJECT:project,GOOGLE_CLOUD_PROJECT:project,BYL_VIDEO_DIR:temp,JAVA_TOOL_OPTIONS:'-Xmx2g'};
  if(resume)env.BYL_VIDEO_RESUME_EXPORT=resume.exportDir;
  const command=JSON.stringify(process.execPath)+' '+JSON.stringify(__filename)+' --child';
  const proc=spawn('firebase',['emulators:exec','--config',path.join(temp,'firebase.json'),'--project',project,'--only','auth,firestore',...(resume?['--import',resume.exportDir]:[]),command],{cwd:temp,env,stdio:'inherit'});
  console.log('DEMO_SNAPSHOT '+temp);
  const stop=()=>proc.kill('SIGINT');process.on('SIGINT',stop);process.on('SIGTERM',stop);
  proc.on('error',error=>{console.error(error.message);process.exitCode=1;});
  proc.on('exit',code=>{process.exitCode=code||0;});
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={copyGenerationCatalogues,externalDemoActionBlocked};
