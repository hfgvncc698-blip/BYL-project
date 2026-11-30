import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source = readFileSync('backend/routes/clubs.js', 'utf8');
const start = source.indexOf('async function generateClientActivationLink(');
const end = source.indexOf('\nfunction buildActivationEmail', start);
let sequence = 0, failure = false, missing = false;
const context = {
  URL, URLSearchParams,
  admin: { auth: () => ({ generatePasswordResetLink: async email => {
    assert.equal(email, 'test@example.invalid');
    if (failure) throw Error('stub-unavailable');
    return 'https://auth.example.invalid/action?' + (missing ? '' : `oobCode=fresh-${++sequence}`);
  } }) },
  langCodeFromAny: value => value, activationContinueUrl: () => 'https://byl.example.invalid/login',
  publicFrontendBaseUrl: () => 'https://byl.example.invalid',
};
vm.createContext(context);
vm.runInContext(source.slice(start, end), context);
const generate = context.generateClientActivationLink;
const first = new URL(await generate('test@example.invalid', 'fr', '/nutrition'));
const second = new URL(await generate('test@example.invalid', 'fr', '/nutrition'));
assert.equal(first.pathname, '/activate-account');
assert.equal(first.searchParams.get('next'), '/nutrition');
assert.notEqual(first.searchParams.get('oobCode'), second.searchParams.get('oobCode'));
for (const next of ['https://evil.invalid', '//evil.invalid', '/nutrition?redirect=evil', '/admin']) {
  assert.equal(new URL(await generate('test@example.invalid', 'fr', next)).searchParams.has('next'), false);
}
failure = true;
await assert.rejects(generate('test@example.invalid', 'fr', '/nutrition'), /stub-unavailable/);
failure = false; missing = true;
await assert.rejects(generate('test@example.invalid', 'fr', '/nutrition'), /activation-code-missing/);
console.log('PASS nutrition activation links: fresh issuance, exact continuation allowlist, generation and missing-code failures. No network or email.');
