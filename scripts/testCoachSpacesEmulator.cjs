// FIRESTORE_EMULATOR_HOST=127.0.0.1:8186 node scripts/testCoachSpacesEmulator.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const host = process.env.FIRESTORE_EMULATOR_HOST || '';
assert.match(host, /^127\.0\.0\.1:\d+$/, 'Local demo emulator required');
const projectId = 'demo-byl-coach-spaces';
const root = 'independent';
const a = 'cs_' + 'a'.repeat(32);
const b = 'cs_' + 'b'.repeat(32);
const spaces = [[root, null], [a, 'club-a'], [b, 'club-b']];

(async () => {
  const { initializeTestEnvironment, assertSucceeds, assertFails } = await import('@firebase/rules-unit-testing');
  const { doc, getDoc, getDocs, collection, setDoc, updateDoc, Timestamp, setLogLevel } = await import('firebase/firestore');
  setLogLevel('silent');
  const env = await initializeTestEnvironment({
    projectId, firestore: {
      host: '127.0.0.1', port: Number(host.split(':')[1]),
      rules: fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8'),
    },
  });
  const seed = data => env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const [key, value] of Object.entries(data)) await setDoc(doc(db, key), value, { merge: true });
  });
  const dbFor = (uid, claims = {}) => env.authenticatedContext(uid, {
    auth_time: 100, email_verified: uid === root,
    ...(uid === root ? {} : { spaceEpoch: '', coachRootUid: root, coachRootAuthTime: 90, firebase: { sign_in_provider: 'custom' } }),
    ...claims,
  }).firestore();
  const read = (db, uid) => getDoc(doc(db, 'clients', uid));
  const patch = (db, uid) => updateDoc(doc(db, 'clients', uid), { note: 'fixture' });
  try {
    await env.clearFirestore();
    await seed({ ['coachSpaceRoots/' + root]: { linked: true }, 'coachInvitations/private': { rootUid: root } });
    for (const [uid, clubId] of spaces) {
      await seed({
        ['users/' + uid]: {
          role: 'coach', clubId, hasActiveSubscription: false, subscriptionStatus: clubId ? 'club_active' : 'active',
          ...(clubId ? { isCoachSpace: true, accountType: 'club_member', clubRole: 'pro' } : {}),
        },
        ['clients/' + uid]: { createdBy: uid, coachId: uid, coachIds: [uid], uid: 'client-' + uid, clubId },
        ...(clubId ? {
          ['coachSpaceLinks/' + uid]: { rootUid: root, clubId, status: 'active' },
          ['clubs/' + clubId]: { ownerUid: 'owner-' + clubId },
          ['clubs/' + clubId + '/members/' + uid]: { role: 'pro', status: 'active' },
        } : {}),
      });
    }
    for (const [uid] of spaces) {
      const db = dbFor(uid);
      for (const [target] of spaces) {
        const expect = uid === target ? assertSucceeds : assertFails;
        await expect(read(db, target));
        await expect(patch(db, target));
      }
      for (const key of ['coachSpaceRoots/' + root, 'coachSpaceLinks/' + a, 'coachInvitations/private']) {
        await assertFails(getDoc(doc(db, key)));
        await assertFails(setDoc(doc(db, key), { status: 'active' }));
      }
      await assertFails(updateDoc(doc(db, 'users', uid), { isCoachSpace: false, spaceRevokedAt: null }));
    }
    console.log('PASS independent/A/B read-write isolation and private records');
    const signal = 'coachSpaceSignals/' + root;
    await seed({ [signal]: { revision: 'test' } });
    const main = dbFor(root);
    await assertSucceeds(getDoc(doc(main, signal)));
    await assertFails(getDocs(collection(main, 'coachSpaceSignals')));
    await assertFails(setDoc(doc(main, signal), { revision: 'fake' }));
    await assertFails(getDoc(doc(dbFor(a), signal)));
    await assertFails(getDoc(doc(env.authenticatedContext('other').firestore(), signal)));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), signal)));
    console.log('PASS private signal, no listing, forgery or cross-account reads');
    const old = dbFor(a);
    await assertFails(read(dbFor(a, { coachRootUid: 'stranger' }), a));
    await assertFails(read(dbFor(a, { firebase: { sign_in_provider: 'password' } }), a));
    await seed({ ['coachSpaceLinks/' + a]: { status: 'disabled' } });
    await assertFails(read(old, a));
    await seed({
      ['coachSpaceLinks/' + a]: { status: 'active' },
      ['users/' + a]: { spaceEpoch: 'new', disabledByClub: true, subscriptionStatus: 'club_disabled', spaceRevokedAt: Timestamp.fromMillis(101000) },
    });
    await assertFails(read(dbFor(a, { auth_time: 102 }), a));
    await assertSucceeds(read(dbFor(b), b));
    await assertSucceeds(read(dbFor(root), root));
    await seed({ ['users/' + a]: { disabledByClub: false, subscriptionStatus: 'club_active' } });
    await assertFails(read(old, a));
    await assertFails(read(dbFor(a, { auth_time: 101 }), a));
    await assertFails(read(dbFor(a, { auth_time: 110 }), a));
    const fresh = dbFor(a, { auth_time: 102, spaceEpoch: 'new' });
    await assertSucceeds(read(fresh, a));
    await seed({ ['users/' + a]: { deletedFromClub: true, subscriptionStatus: 'club_deleted' } });
    await assertFails(read(fresh, a));
    await assertFails(patch(fresh, a));
    await assertSucceeds(read(dbFor(b), b));
    console.log('PASS link, provider, suspension, reactivation cutoff and deletion');
    await seed({ ['messagingRevocations/' + root]: { blocked: false, revokedAt: Timestamp.fromMillis(90000) } });
    await assertFails(read(dbFor(b), b));
    await assertSucceeds(read(dbFor(b, { coachRootAuthTime: 91 }), b));
    console.log('PASS root revocation cutoff');
  } finally { await env.cleanup(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
