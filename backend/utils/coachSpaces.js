const crypto = require('node:crypto');
const isOwner = user => user.accountType === 'club_owner' || user.clubRole === 'owner';
const alias = uid => /^cs_[a-f0-9]{32}$/.test(uid);
const email = value => String(value || '').trim().toLowerCase();
function check(ok, message = 'forbidden', status = 403) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

function createCoachSpaces(db, { auth, timestamp, active, professional, notify }) {
  const ref = (name, id) => db.collection(name).doc(id);
  // The client may read only this opaque invalidation marker, never the invitation.
  const signal = (tx, uid) => tx.set(ref('coachSpaceSignals', uid), { revision: crypto.randomUUID() });
  const links = uid => db.collection('coachSpaceLinks').where('rootUid', '==', uid);
  const rootRef = uid => ref('coachSpaceRoots', uid);
  const read = async (tx, doc) => (await tx.get(doc)).data();

  async function root(tx, token, verified = true) {
    check(!alias(token.uid) && !token.coachRootUid && token.email);
    if (verified) check(token.email_verified === true, 'email-verification-required');
    const user = await read(tx, ref('users', token.uid));
    check(user?.role === 'coach' && !user.isCoachSpace && !user.disabled &&
      !['disabled', 'deleted', 'removed'].includes(user.status));
    const marker = await read(tx, ref('messagingRevocations', token.uid));
    check(!marker || (!marker.deleted && marker.blocked === false &&
      token.auth_time * 1000 > marker.revokedAt.toMillis()));
    return user;
  }

  async function owner(tx, clubId, uid) {
    const club = await read(tx, ref('clubs', clubId));
    const user = await read(tx, ref('users', uid));
    check(club && (club.ownerUid ?? clubId) === uid && user?.clubId === clubId &&
      (user.clubRole === 'owner' || user.accountType === 'club_owner') &&
      active(user) && professional(user) && active(club), 'club-owner-required');
    return user;
  }

  // Serialise both invitation acceptance and new account creation on the same document.
  async function capacity(tx, clubId, user) {
    const lock = ref('coachSpaceQuotas', clubId);
    await tx.get(lock);
    const limit = Number(user.proLimit ?? user.proAccess?.proLimit ?? 0);
    if (limit > 0) {
      const members = await tx.get(ref('clubs', clubId).collection('members').select('role', 'status'));
      const users = await tx.get(db.collection('users').where('clubId', '==', clubId)
        .select('clubRole', 'deletedFromClub', 'subscriptionStatus'));
      const ids = new Set(members.docs.filter(d => d.data().role !== 'owner' && d.data().status !== 'deleted').map(d => d.id));
      for (const d of users.docs) {
        const u = d.data();
        if (u.clubRole !== 'owner' && !u.deletedFromClub && u.subscriptionStatus !== 'club_deleted') ids.add(d.id);
      }
      check(ids.size < limit, 'club-pro-limit-reached');
    }
    tx.set(lock, { updatedAt: timestamp() });
  }

  async function invite(req, address, proType, specialty) {
    let account;
    try { account = await auth.getUserByEmail(address); }
    catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
    if (!account || account.disabled || alias(account.uid) || account.uid === req.auth.uid) return { ok: true };
    const clubId = req.clubId;
    const created = await db.runTransaction(async tx => {
      await req.auth.assertMessagingSession(tx);
      const inviter = await owner(tx, clubId, req.auth.uid);
      const target = await read(tx, ref('users', account.uid));
      if (target?.role !== 'coach' || isOwner(target) || target.disabled || target.clubId === clubId || target.isCoachSpace) return;
      const spaces = await tx.get(links(account.uid));
      if (spaces.docs.some(d => d.data().clubId === clubId && d.data().status !== 'deleted')) return;
      const key = crypto.createHash('sha256').update(JSON.stringify([clubId, account.uid])).digest('hex');
      const gate = ref('coachInvitationLimits', key);
      const prior = await read(tx, gate);
      const now = Date.now();
      if (prior?.until > now) return;
      const expiresAt = now + 7 * 86400000;
      const clubName = String(inviter.clubName || 'Club').slice(0, 120);
      tx.set(gate, { until: expiresAt });
      tx.create(db.collection('coachInvitations').doc(), {
        rootUid: account.uid, email: address, clubId, clubName, ownerUid: req.auth.uid,
        proType, specialty, status: 'pending', createdAt: timestamp(), expiresAt,
      });
      signal(tx, account.uid);
      return { language: target.preferredLang || target.settings?.defaultLanguage || 'fr' };
    });
    if (created) notify(address, created.language).catch(() => console.warn('[clubs] invitation delivery failed'));
    return { ok: true };
  }

  function add(tx, token, user, invitation, inviter) {
    const uid = 'cs_' + crypto.randomBytes(16).toString('hex');
    const clubId = invitation?.clubId || null;
    const now = timestamp();
    const profile = {
      firstName: user.firstName || '', lastName: user.lastName || '',
      role: 'coach', isCoachSpace: true, clubId, accountType: clubId ? 'club_member' : 'pro',
      accessViaClub: !!clubId, hasActiveSubscription: false, subscriptionStatus: clubId ? 'club_active' : 'inactive',
      modules: [], createdAt: now, updatedAt: now,
    };
    if (clubId) {
      const { proType, specialty } = invitation;
      const modules = proType === 'complete' ? ['sport', 'nutrition'] : [proType];
      const packageKey = inviter.packageKey || inviter.proAccess?.packageKey || 'club';
      const packageTier = inviter.packageTier || inviter.proAccess?.packageTier || '';
      const clientLimit = inviter.clientLimit ?? inviter.proAccess?.clientLimit ?? null;
      Object.assign(profile, {
        proType, specialty, modules, clubRole: 'pro', clubName: inviter.clubName || '',
        clubLogoUrl: inviter.clubLogoUrl || '', clubPrimaryColor: inviter.clubPrimaryColor || '',
        packageKey, packageTier, clientLimit,
        proAccess: { packageKey, packageTier, clientLimit, modules, managedByClub: true,
          branding: inviter.branding || inviter.proAccess?.branding || '',
          brandingLabel: inviter.brandingLabel || inviter.proAccess?.brandingLabel || '' },
      });
      tx.create(ref('clubs', clubId).collection('members').doc(uid), {
        uid, role: 'pro', status: 'active', firstName: profile.firstName, lastName: profile.lastName,
        email: invitation.email, proType, specialty, createdBy: invitation.ownerUid, createdAt: now, updatedAt: now,
      });
    }
    tx.create(ref('users', uid), profile);
    tx.create(ref('coachSpaceLinks', uid), { rootUid: token.uid, clubId, status: 'active', createdAt: now });
    tx.set(rootRef(token.uid), { linked: true, updatedAt: now }, { merge: true });
  }

  async function decide(token, id, decision) {
    check(/^[A-Za-z0-9]{20}$/.test(id) && ['accept', 'decline'].includes(decision), 'invalid-decision', 400);
    return db.runTransaction(async tx => {
      const user = await root(tx, token);
      const doc = ref('coachInvitations', id);
      const invite = await read(tx, doc);
      check(invite?.rootUid === token.uid && invite.email === email(token.email));
      check(invite.status === 'pending' && invite.expiresAt > Date.now(), 'invitation-unavailable', 409);
      if (decision === 'accept') {
        check(!isOwner(user));
        await tx.get(rootRef(token.uid));
        const spaces = await tx.get(links(token.uid));
        check(user.clubId !== invite.clubId && !spaces.docs.some(d => d.data().clubId === invite.clubId &&
          d.data().status !== 'deleted'), 'space-exists', 409);
        const inviter = await owner(tx, invite.clubId, invite.ownerUid);
        await capacity(tx, invite.clubId, inviter);
        add(tx, token, user, invite, inviter);
      }
      signal(tx, token.uid);
      tx.update(doc, { status: decision === 'accept' ? 'accepted' : 'declined', decidedAt: timestamp() });
      return { ok: true };
    });
  }

  async function independent(token) {
    return db.runTransaction(async tx => {
      const user = await root(tx, token);
      await tx.get(rootRef(token.uid));
      check(user.clubId && user.accountType === 'club_member' &&
        !(await tx.get(links(token.uid))).docs.some(d => !d.data().clubId), 'space-exists', 409);
      add(tx, token, user);
      return { ok: true };
    });
  }

  function summary(uid, user, primary) {
    return { uid, primary, clubId: user.clubId || null, clubName: user.clubName || '',
      proType: user.proType || '', status: active(user) ? 'active' : 'disabled' };
  }

  async function list(token) {
    return db.runTransaction(async tx => {
      const user = await root(tx, token, false);
      const rows = await tx.get(links(token.uid));
      const spaces = [summary(token.uid, user, true)];
      for (const link of rows.docs) {
        if (link.data().status !== 'active') continue;
        const profile = await read(tx, ref('users', link.id));
        if (profile?.isCoachSpace && active(profile) && profile.clubId === link.data().clubId)
          spaces.push(summary(link.id, profile, false));
      }
      if (isOwner(user)) return { linked: rows.docs.length > 0, spaces, invitations: [] };
      const pending = await tx.get(db.collection('coachInvitations').where('rootUid', '==', token.uid));
      const invitations = pending.docs.flatMap(d => {
        const { status, expiresAt, clubId, clubName, specialty, proType, email: address } = d.data();
        return status === 'pending' && expiresAt > Date.now() && address === email(token.email)
          ? [{ id: d.id, expiresAt, clubId, clubName, specialty, proType }] : [];
      });
      return { linked: rows.docs.length > 0, spaces, invitations };
    });
  }

  async function issue(token, uid) {
    check(alias(uid));
    const spaceEpoch = await db.runTransaction(async tx => {
      await root(tx, token);
      const link = await read(tx, ref('coachSpaceLinks', uid));
      check(link?.rootUid === token.uid && link.status === 'active');
      const profile = await read(tx, ref('users', uid));
      check(profile?.isCoachSpace && profile.role === 'coach' && active(profile) && profile.clubId === link.clubId);
      if (link.clubId) {
        const member = await read(tx, ref('clubs', link.clubId).collection('members').doc(uid));
        check(member?.status === 'active' && member.role !== 'owner');
      }
      return profile.spaceEpoch || '';
    });
    return { token: await auth.createCustomToken(uid, { spaceEpoch, coachRootUid: token.uid, coachRootAuthTime: token.auth_time }) };
  }

  return { invite, decide, independent, list, issue, capacity, owner };
}
module.exports = { createCoachSpaces, alias };
