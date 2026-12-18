import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const scanner = fileURLToPath(new URL('./checkSecrets.mjs', import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'byl-secret-test-'));
const write = (file, value) => fs.writeFileSync(path.join(dir,file),value);
const git = (...args) => execFileSync('git',args,{cwd:dir,stdio:'pipe'});
const marker = randomBytes(20).toString('hex');
const localValue = randomBytes(20).toString('hex');
function check(expected,...args) {
  const result = spawnSync(process.execPath,[scanner,...args],{cwd:dir,encoding:'utf8'});
  assert.equal((result.stdout+result.stderr).includes(marker),false);
  assert.equal((result.stdout+result.stderr).includes(localValue),false);
  assert.equal(result.status,expected);
}
try {
  git('init','-q');
  fs.copyFileSync('.gitignore',path.join(dir,'.gitignore'));
  for (const name of ['.env.staging','a/b/.env.local','a/key.pem','credentials-prod.json','serviceAccountKey2.json']) {
    git('check-ignore','--no-index',name);
  }
  write('.env.example','ADMIN_SEARCH_KEY=replace_me');
  write('.env','ADMIN_SEARCH_KEY='+localValue);
  write('code.js','ok');
  check(0,'--repo');
  for (const value of [localValue,'\0sk_'+'live_'+marker,'const token="'+marker+'"',
    'password="!'+marker+'?"','-----BEGIN '+'PRIVATE KEY-----','ADMIN_SEARCH_KEY='+marker]) {
    write('code.js',value);
    check(1,'--repo');
  }
  git('add','code.js');
  write('code.js','ok');
  check(1,'--staged');
  check(1,'--repo');
  check(0,'code.js');
  check(1,'.env');
  check(2,'missing');
  fs.symlinkSync('code.js',path.join(dir,'link'));
  check(2,'link');
  const script=fs.readFileSync('deploy.sh','utf8');
  assert.ok(script.includes('node scripts/checkSecrets.mjs --repo\npreflight'));
  assert.match(script,/node scripts\/checkSecrets\.mjs "[^"]+front-check" [^\n]+backend-check"[\s\S]+\nopen_remote_connection\n/);
  console.log('Contrôle des secrets et masquage validés sur données fictives.');
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
