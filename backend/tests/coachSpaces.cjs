const assert = require('node:assert/strict');
const { createCoachSpaces, alias } = require('../utils/coachSpaces');
const { createClubDeparture } = require('../utils/clubDeparture');

// In-memory serial transactions. Real Firestore conflict handling is tested separately.
const rows = new Map();
let number = 0;
const ref = path => ({
  path, collection: name => collection(path + '/' + name),
  get: async () => ({ id: path.split('/').pop(), data: () => structuredClone(rows.get(path)) }),
});
const collection = (path, test = () => true) => ({
  doc: (id = String(++number).padStart(20, '0')) => ref(path + '/' + id),
  where: (field, op, value) => {
    assert.equal(op, '==');
    return collection(path, row => row[field] === value);
  },
  select() { return this; },
  async get() {
    const keys = [...rows.keys()].filter(k => k.slice(0, k.lastIndexOf('/')) === path && test(rows.get(k)));
    return { docs: await Promise.all(keys.map(k => ref(k).get())) };
  },
});
let queue = Promise.resolve();
const db = {
  collection,
  runTransaction(fn) {
    const work = queue.then(async () => {
      const writes = new Map();
      const result = await fn({
        get(target) { assert.equal(writes.size, 0); return target.get(); },
        set(target, data) { writes.set(target.path, data); },
        update(target, data) {
          assert(rows.has(target.path));
          writes.set(target.path, { ...rows.get(target.path), ...data });
        },
        create(target, data) {
          assert(!rows.has(target.path));
          writes.set(target.path, data);
        },
      });
      for (const [k,v] of writes) rows.set(k,v);
      return result;
    });
    queue = work.catch(() => {});
    return work;
  },
};

const token = uid => ({ uid, email: uid + '@example.invalid', auth_time: 12, email_verified: true });
const notices = [];
const service = createCoachSpaces(db, {
  auth: {
    async getUserByEmail(address) { return { uid: address.split('@')[0] }; },
    async createCustomToken(uid, claims) { return { uid, claims }; },
  },
  active: profile => profile && !profile.disabledByClub,
  timestamp: Date.now, professional: user => user.subscriptionStatus === 'active',
  notify: async address => notices.push(address),
});
for (const clubId of ['a','b','c']) {
  rows.set('clubs/' + clubId, { ownerUid: clubId });
  rows.set('users/' + clubId, { role: 'coach', clubId, clubRole: 'owner', proLimit: 1, subscriptionStatus: 'active' });
}
const primary = { role: 'coach', accountType: 'pro', subscriptionStatus: 'inactive', clients: ['private'] };
for (const uid of ['one', 'two']) rows.set('users/' + uid, structuredClone(primary));
const invite = (clubId, uid) => service.invite({ clubId, auth: { uid: clubId, assertMessagingSession: async () => {} } },
  token(uid).email, 'sport', 'Sport');
const one = token('one'), two = token('two');
const pending = async who => (await service.list(who)).invitations[0].id;

(async () => {
  assert.deepEqual(await invite('a', 'unknown'), { ok: true });
  await invite('a', 'one');
  await invite('a', 'one');
  assert.equal(notices.length, 1);
  const marker = rows.get('coachSpaceSignals/one');
  assert.deepEqual(Object.keys(marker), ['revision']);
  const a = await pending(one);
  await assert.rejects(service.decide(two, a, 'accept'), /forbidden/);
  await assert.rejects(service.decide({ ...one, email_verified: false }, a, 'accept'), /verification/);
  await assert.rejects(service.decide({ ...one, email: two.email }, a, 'accept'), /forbidden/);
  for (const role of [{ accountType: 'club_owner' }, { clubRole: 'owner' }]) {
    rows.set('users/one', { ...primary, clubId: 'other', ...role });
    assert.equal((await service.list(one)).invitations.length, 0);
    const previous = structuredClone(rows);
    await assert.rejects(service.decide(one, a, 'accept'), { status: 403 });
    assert.deepEqual(rows, previous);
  }
  rows.set('users/one', structuredClone(primary));
  await service.decide(one, a, 'decline');
  assert.notEqual(rows.get('coachSpaceSignals/one').revision, marker.revision);
  await assert.rejects(service.decide(one, a, 'accept'), /unavailable/);
  assert.equal((await service.list(one)).spaces.length, 1);

  await invite('b', 'one');
  await invite('b', 'two');
  const first = await pending(one), second = await pending(two);
  const outcomes = await Promise.allSettled([service.decide(one, first, 'accept'), service.decide(two, second, 'accept')]);
  assert.equal(outcomes[0].status, 'fulfilled');
  assert.match(outcomes[1].reason.message, /pro-limit/);
  await assert.rejects(service.decide(one, first, 'accept'), /unavailable/);
  const space = (await service.list(one)).spaces[1];
  assert(alias(space.uid));
  assert.deepEqual(rows.get('users/one'), primary);
  assert(!rows.get('users/' + space.uid).clients);
  assert.equal((await service.issue(one, space.uid)).token.claims.coachRootUid, one.uid);
  await assert.rejects(service.issue(two, space.uid), /forbidden/);
  await assert.rejects(service.list(token(space.uid)), /forbidden/);
  await assert.rejects(service.independent(one), /space-exists/);
  rows.get('coachSpaceLinks/' + space.uid).status = 'deleted';
  await assert.rejects(service.issue(one, space.uid), /forbidden/);

  await invite('c', 'one');
  const expired = await pending(one);
  rows.get('coachInvitations/' + expired).expiresAt = 0;
  await assert.rejects(service.decide(one, expired, 'accept'), /unavailable/);
  rows.set('users/old', { role: 'coach', accountType: 'club_member', clubId: 'c' });
  const old = token('old');
  await service.independent(old);
  await assert.rejects(service.independent(old), /space-exists/);
  await assert.rejects(createClubDeparture(db).preview(old.uid), /multi-espace/);
  rows.get('users/old').disabledByClub = true;
  const independent = (await service.list(old)).spaces[1];
  assert.equal(rows.get('users/' + independent.uid).subscriptionStatus, 'inactive');
  assert.equal((await service.issue(old, independent.uid)).token.uid, independent.uid);
  console.log('Coach spaces: invitations, quota, isolation, revocation and legacy membership passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
