import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Timestamp } from 'firebase/firestore';
import { serializeProfileScope } from '../src/utils/profileScope.mjs';

const scope = (proAccess, clubIds = ['club-a'], expiry = new Timestamp(10, 123)) =>
  serializeProfileScope(['coach', 'club-a', clubIds, null, false, 'active',
    'club_owner', 'manager', 'active', true, ['sport', 'nutrition'], proAccess, expiry]);

test('reordered Firestore map keys, including nested keys, do not reload the session', () => {
  assert.equal(scope({ proLimit: 5, allowed: { sports: true, nutrition: false } }),
               scope({ allowed: { nutrition: false, sports: true }, proLimit: 5 }));
});

test('real changes in permissions, memberships, timestamps or ordered arrays remain detectable', () => {
  const access = { proLimit: 5, allowed: { nutrition: false } };
  const initial = scope(access);
  assert.notEqual(initial, scope({ ...access, allowed: { nutrition: true } }));
  assert.notEqual(initial, scope({ proLimit: 5 }));
  assert.notEqual(initial, scope(access, ['club-b']));
  assert.notEqual(initial, scope(access, undefined, new Timestamp(10, 124)));
  assert.notEqual(scope(access, ['a', 'b']), scope(access, ['b', 'a']));
});

test('special map keys are represented, not dropped', () => {
  assert.notEqual(scope(JSON.parse('{"__proto__":false}')), scope({}));
});
