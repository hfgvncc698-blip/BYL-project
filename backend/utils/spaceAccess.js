const { alias } = require('./coachSpaces');

// A cached ID token survives a club suspension. Read the current cutoff on
// every authenticated request, including requests made before reactivation.
async function spaceAccess(admin, token) {
  const db = admin.firestore();
  const delegated = alias(token.uid);
  if (delegated && (token.firebase?.sign_in_provider !== 'custom' ||
      !token.coachRootUid || !Number.isInteger(token.coachRootAuthTime))) return null;
  const refs = [db.collection('users').doc(token.uid)];
  if (delegated) {
    refs.push(db.collection('coachSpaceLinks').doc(token.uid),
      db.collection('messagingRevocations').doc(token.coachRootUid));
  }
  const [profile, link, marker] = await db.getAll(...refs, {fieldMask: [
    'accountType', 'subscriptionStatus', 'disabledByClub', 'deletedFromClub', 'spaceRevokedAt', 'spaceEpoch',
    'isCoachSpace', 'clubId', 'rootUid', 'status', 'blocked', 'deleted', 'revokedAt',
  ]});
  const user = profile.data() || {};
  if (user.disabledByClub || user.deletedFromClub ||
      ['club_disabled', 'club_deleted'].includes(user.subscriptionStatus) ||
      (user.spaceRevokedAt && !(token.auth_time * 1000 > user.spaceRevokedAt.toMillis()))) return null;
  if (!delegated) return user.isCoachSpace ? null : { accountType: user.accountType };
  const binding = link.data();
  if (!user.isCoachSpace || token.spaceEpoch !== (user.spaceEpoch || '') || binding?.status !== 'active' || binding.rootUid !== token.coachRootUid ||
      binding.clubId !== user.clubId || !require('./messagingRevocation').permits(marker.data(), token.coachRootAuthTime)) return null;
  const root = await admin.auth().getUser(binding.rootUid);
  if (root.disabled || !root.emailVerified || token.coachRootAuthTime * 1000 < Date.parse(root.tokensValidAfterTime)) return null;
  return { accountType: user.accountType, billingEmail: user.clubId ? null : root.email };
}

module.exports = { spaceAccess };
