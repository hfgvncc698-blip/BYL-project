// Local, read-only gate. Never print data, command errors or matching lines.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseEnv } from 'node:util';

const forbidden = /^(?:\.env(?:\..*)?|\.npmrc|\.netrc|id_rsa|id_ed25519|.*\.(?:pem|key|p8|p12|pfx)|(?:.*firebase-adminsdk|serviceAccount|firebase-service-account|credentials).*\.json)$/i;
const provider = /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:sk|rk)_(?:live|test)_[\w-]{16,}|whsec_[\w-]{16,}|sk-(?:proj-)?[\w-]{28,}|gh[pousr]_[\w]{30,}|github_pat_[\w]{30,}|(?:AKIA|ASIA)[A-Z0-9]{16}|xox[baprs]-[\w-]{15,}|npm_[\w]{30,}|AIza[\w-]{35}|(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s/:]+:[^\s/@]+@/g;
const assignment = /\b[\w-]{0,64}(?:secret|private[_-]?key|admin[_-]?search[_-]?key|api[_-]?key|access[_-]?token|auth[_-]?token|geocoding[_-]?key|webhook[_-]?secret|(?<![\w-])(?:password|token))["']?\s*[:=]\s*["'`]([^\r\n"'`]{12,256})["'`]/gi;
const envAssignment = /^[ \t]*(?:export\s+)?[\w-]*(?:SECRET|KEY|TOKEN|PASSWORD)\s*=\s*([\w+./=-]{12,})\s*$/gm;
const git = (...args) => execFileSync('git', args, { stdio: ['ignore','pipe','pipe'], maxBuffer: 256 * 1024 * 1024 });
const files = (...args) => git(...args).toString().split('\0').filter(Boolean);
const known = new Set();
const hash = value => createHash('sha256').update(value).digest('hex');
// Only the reviewed public Firebase configuration and existing synthetic fixtures.
const isPublicKey = value => value.startsWith('AIza') && [
  'b149e509f0b23cc527460bd7e85ecb7c079f898caa7a93f1caa2fd860d002431',
  '0b13f081861034394f3ba49556d5da560129fa482fb7ff191d755a4ca50ce480',
].includes(hash(value));
const fixtures = new Map([
  ['scripts/testNutritionInvitationJourney.mjs', 'fb36660c84c01121a45b7b62559c30fec594d7b9f4c93a425eb658a5009f00f5'],
  ['scripts/seedCoachVideoDemo.cjs', 'c388ce206ab93dcbe14c80884646ba124be81bd581213e35a7f2f324ad2cf9da'],
  ['scripts/prepareClubVideoDemo.cjs', 'a2e103fe9e3f70e2d2caced8421bc3e90020051b8f1ec48cffd633e338bdb3d4'],
  ['BYL_LOT7A_MATRICE_TESTS.md', '8524a66812f3b42b19f2af8329ff7cb44531a61c2918493e09e6392db8a734f8'],
  ['scripts/auditPaymentsMock.cjs', '8524a66812f3b42b19f2af8329ff7cb44531a61c2918493e09e6392db8a734f8'],
  ['scripts/testCoachSpaceSession.cjs', '98693bc3b4e0e5284cddff2a9789bb40a492e0848bb272316bf2e4e1d443fd48'],
  ['scripts/createClubClientInfrastructureTest.cjs', 'dac6aff2519d22671c2035c5bbf3b7ec16157f7ef5185a4b1b65ace7439992d6'],
  ['scripts/createClubTestAccount.cjs', '5bb382dcd17da3082defe937a6a4ac96ce44357f78328fc23cfe8a2253dad36b'],
  ['scripts/testActivationEmailFlow.cjs', '080693cb88747d870aa552cb858c5e3f69ec02dc7688776dde5c2f106f31d4c4'],
  ['scripts/testCoachVideoDemoResume.cjs', '49e7fe32454e3248d317d70a771bc95559df96115fe9a01faca5972e0475c1d6'],
]);
let failures = 0;

function inspect(file, data, source) {
  const name = path.basename(file);
  const example = source && /^\.env(?:\..+)?\.example$/.test(name);
  let reason = !example && forbidden.test(name) && 'fichier sensible';
  // Quarantine the old Nutrition overlay even after the local key changes.
  if (!source && data[0] === 0x1f && data[1] === 0x8b &&
      hash(data) === '31063c3dcf0917986008a54bd77beed8dcc2540673d9c9b95c65b76d47598fa4') {
    reason = 'ancienne archive à reconstruire';
  }
  const binary = data.subarray(0,8192).includes(0) && /\.(?:png|webp|jpg|gif|mp4|mov|woff2?|ttf|avif|pdf|gz|tgz)$/i.test(file);
  const text = data.toString(binary ? 'latin1' : 'utf8');
  for (const match of text.matchAll(provider)) {
    if (!isPublicKey(match[0])) { reason = 'format de clé'; break; }
  }
  for (const [,value] of binary ? [] : [...text.matchAll(assignment), ...text.matchAll(envAssignment)]) {
    // Exclude translated labels and interpolated template expressions.
    if ((/\s/.test(value) && !/\d/.test(value)) || value.includes('${')) continue;
    if (source && fixtures.get(file) === hash(value)) continue;
    if (!isPublicKey(value) && !/^(?:process\.env\.|import\.meta\.env\.|undefined$|replace_me$|your_|example_)/i.test(value)) {
      reason = 'identifiant en clair';
      break;
    }
  }
  for (const value of known) {
    if (data.includes(value)) { reason = 'valeur privée locale'; break; }
  }
  if (reason) {
    failures++;
    const safe = provider.test(file) || [...known].some(v => file.includes(v)) ? '[masqué]' : JSON.stringify(file);
    provider.lastIndex = 0;
    if (failures <= 12) console.error('Blocage', reason, safe);
  }
}

function scan(file, source = false, functionsRoot = false) {
  const stat = fs.lstatSync(file);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(file)) {
      if (functionsRoot && ['node_modules','.git'].includes(entry)) continue;
      scan(path.join(file, entry), source);
    }
  } else if (stat.isFile()) inspect(file, fs.readFileSync(file), source);
  else throw new Error();
}

try {
  for (const dir of ['.', 'backend', 'functions']) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).filter(n => /^\.env($|\.)/.test(n) && !n.endsWith('.example'))) {
      const file = path.join(dir,name);
      if (!fs.lstatSync(file).isFile()) throw new Error();
      for (const [k,v] of Object.entries(parseEnv(fs.readFileSync(file,'utf8')))) {
        if (/KEY|TOKEN|SECRET|PASS|CREDENTIAL/i.test(k) && v.length >= 10 && !isPublicKey(v) && !/^(pk_(live|test)_|replace_me$)/i.test(v)) known.add(v);
      }
    }
  }
  const args = process.argv.slice(2);
  if (args.includes('--repo')) args.push('--staged');
  if (!args.length) throw new Error();
  for (const arg of args) {
    if (arg === '--repo') {
      for (const file of files('ls-files','-z','--cached','--others','--exclude-standard')) scan(file,true);
    } else if (arg === '--staged') {
      for (const file of files('diff','--cached','--name-only','--diff-filter=ACMRT','-z')) inspect(file,git('show',':'+file),true);
    } else if (arg === '--functions') scan('functions',false,true);
    else scan(arg);
  }
  if (failures) process.exitCode = 1;
} catch {
  console.error('Contrôle des secrets incomplet. Vérifier les fichiers, liens, droits et outils locaux.');
  process.exitCode = 2;
}
