// Real Firestore Rules evaluation, exclusively against the demo emulator.
// Never load service-account credentials or fall back to a production project.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const host = process.env.FIRESTORE_EMULATOR_HOST || '';
assert.match(host, /^(127\.0\.0\.1|localhost):\d+$/, 'Local emulator required; refusing any remote database');
const projectId = 'demo-byl-security';
const coach = clubId => ({ role: 'coach', hasActiveSubscription: false, subscriptionStatus: 'active', emailVerificationRequired: false, clubId, modules: ['sport', 'nutrition'] });
const client = (owner, clubId = null) => ({ createdBy: owner, coachId: owner, coachIds: [owner], uid: 'patient', clubId });
const ownProfile = extra => ({ role: 'particulier', subscriptionStatus: 'free', hasActiveSubscription: false, accountType: '', clubId: null, clubRole: '', stripeCustomerId: null, stripeSubscriptionId: null, ...extra });
let passed = 0;
async function test(name, run) { await run(); passed++; console.log(`PASS ${name}`); }

(async () => {
  // Use the ESM SDK consistently with the actual browser operation module.
  const { initializeTestEnvironment, assertSucceeds, assertFails } = await import('@firebase/rules-unit-testing');
  const { collection, query, where, or, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, writeBatch, Timestamp, serverTimestamp } = await import('firebase/firestore');
  const [emulatorHost, port] = host.split(':');
  const env = await initializeTestEnvironment({ projectId, firestore: { host: emulatorHost, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8') } });
  const { createProgramCreationOperation, createProgramAssignmentOperation } = await import('../src/utils/programWriteOperations.js');
  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const fixtures = {
        'sessions/unlinked-null': {clientId:'other', clientDocId:null, userId:null},
        'sessions/pro-planned': {clientId:'patient', coachId:'coach-a', createdBy:'coach-a', start:1, end:2, status:'à venir'},
        'sessions/club-planned': {clientId:'patient', clubId:'club-one', start:1, end:2},
        'sessions/personal': {clientId:'patient', createdBy:'patient', start:1, end:2},
        'users/coach-a': coach(null), 'users/coach-b': coach(null),
        'clubs/club-one': {ownerUid:'club-owner'},
        'clubs/club-one/members/club-a': {role:'pro',status:'active'},
        'clubs/club-one/members/club-b': {role:'pro',status:'active'},
        'clubs/club-two': {ownerUid:'other-owner'},
        'clubs/club-two/members/club-other': {role:'pro',status:'active'},
        'users/empty-a': coach(''), 'users/club-a': coach('club-one'), 'users/club-b': coach('club-one'),
        'users/club-other': coach('club-two'),
        'users/patient': ownProfile({ linkedClientId: 'owned-client' }),
        'users/assigned-reader': ownProfile({}),
        'users/admin': { role: 'admin' },
        'users/trial': { ...coach(null), subscriptionStatus: 'trialing', trialEndsAt: Timestamp.fromMillis(Date.now() + 86_400_000) },
        'users/expired': { ...coach(null), subscriptionStatus: 'trialing', trialEndsAt: Timestamp.fromMillis(Date.now() - 86_400_000) },
        'clients/foreign': client('coach-b'),
        'clients/empty-club': client('coach-b', ''),
        'clients/club-client': client('club-b', 'club-one'),
        'clients/owned-client': client('coach-a'),
        'clients/legacy': { ...client('coach-a'), uid: 'legacy-placeholder', linkedUserId: 'legacy-user' },
        'clients/unlinked': { ...client('coach-a'), uid: 'someone-else', email: 'new-user@example.invalid' },
        'clients/trial-client': client('trial'),
        'clients/expired-client': client('expired'),
        'clients/trial-client/nutrition_assessments/bilan': { notes: 'fixture', clientShare: { enabled: false } },
        'clients/expired-client/nutrition_assessments/bilan': { notes: 'fixture', clientShare: { enabled: false } },
        'clients/owned-client/nutrition_assessments/shared': { notes: 'fixture', clientShare: { enabled: true } },
        'clients/owned-client/nutrition_assessments/private': { notes: 'fixture', clientShare: { enabled: false } },
        'clients/owned-client/programmes/copy': { title: 'Copy', sessions: [] },
        'users/nutrition-only': { ...coach(null), modules: ['nutrition'] },
        'clients/nutrition-owned': client('nutrition-only'),
        'programmes/public': { isActive: true, visibility: 'public', createdBy: 'coach-b', title: 'Public', clubId: null },
        'programmes/private': { isActive: true, visibility: 'private', origine: 'manual', source: 'manual', isPremiumOnly: false, createdBy: 'coach-a', clubId: null, title: 'Private' },
        'programmes/assigned': { isActive: true, visibility: 'private', origine: 'manual', source: 'manual', isPremiumOnly: false, createdBy: 'coach-a', clientId: 'assigned-reader', clubId: null, title: 'Assigned root' },
        'checkout_program_requests/private': { uid: 'patient', options: { fixture: true } },
        'stripe_subscription_sync/private': { requestedRevision: 2, appliedRevision: 1 },
        'session_email_deliveries/private': { clientId: 'owned-client', status: 'sending' },
      };
      await Promise.all(Object.entries(fixtures).map(([key, value]) => setDoc(doc(db, key), value)));
    });
    const dbFor = (uid, claims = {}) => env.authenticatedContext(uid, { email: `${uid}@example.invalid`, email_verified: true, ...claims }).firestore();
    const anon = env.unauthenticatedContext().firestore();
    const read = (db, key) => getDoc(doc(db, key));
    const patch = (db, key, value = { title: 'Edited' }) => updateDoc(doc(db, key), value);

    await test('client directory OR preserves owner fields and excludes unrelated accounts and malformed maps',async()=>{
      const seed={'clients/list-array':{coachIds:['coach-a']},'clients/list-owner':{createdBy:'coach-a'},
        'clients/list-id':{coachId:'coach-a'},'clients/list-foreign':{coachIds:['coach-b']},
        'clients/list-map':{coachIds:{'coach-a':true}}};
      await env.withSecurityRulesDisabled(async ctx=>{for(const [key,data] of Object.entries(seed))await setDoc(doc(ctx.firestore(),key),data);});
      const lookup=(db,uid)=>getDocs(query(collection(db,'clients'),or(where('createdBy','==',uid),where('coachId','==',uid),where('coachIds','array-contains',uid))));
      const result=await assertSucceeds(lookup(dbFor('coach-a'),'coach-a'));
      const ids=result.docs.map(d=>d.id);
      for(const id of ['list-array','list-owner','list-id'])assert.ok(ids.includes(id));
      for(const id of ['list-foreign','list-map'])assert.ok(!ids.includes(id));
      await assertFails(lookup(dbFor('coach-b'),'coach-a'));await assertFails(lookup(dbFor('expired'),'expired'));
      await assertFails(read(dbFor('coach-a'),'clients/list-map'));
      await assertFails(getDocs(collection(dbFor('coach-a'),'clients')));
      const signal='coachPageTemplateRevisions/coach-a';
      await assertSucceeds(read(dbFor('coach-a'),signal));
      await assertFails(read(dbFor('coach-b'),signal));
      await assertFails(setDoc(doc(dbFor('coach-a'),signal),{revision:1}));
      await assertFails(read(dbFor('coach-a'),'coachPageLists/list-array/coachClientListViews/v1-1-1'));
      await assertFails(setDoc(doc(dbFor('coach-a'),'coachPageLists/list-array/coachClientListViews/v1-1-1'),{data:{}}));
    });
    await test('professional thread denies stale aliases, replacement, former coach and revoked writes', async()=>{
      const conversation='conversations/security__coach-a';
      const history=conversation+'/messages/first';
      const setFixture=(key,data)=>env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),key),data,{merge:true}));
      await setFixture('clients/security',{authUid:'patient',linkedUserId:'patient',coachId:'coach-a'});
      await setFixture(conversation,{clientId:'security',clientUid:'patient',professionalUid:'coach-a',participantUids:['patient','coach-a']});
      await setFixture(history,{text:'fixture'});
      const patient=dbFor('patient'), professional=dbFor('coach-a');
      await assertSucceeds(read(patient,history));await assertSucceeds(read(professional,history));
      const send=database=>setDoc(doc(database,conversation+'/messages/attempt'),{text:'fixture',senderUid:'patient',type:'text',createdAt:serverTimestamp(),createdAtIso:'2026-01-01'});
      await assertSucceeds(send(patient));
      await assertSucceeds(patch(patient,conversation,{'readAtBy.patient':serverTimestamp()}));
      await setFixture('clients/security',{authUid:'replacement'});
      await assertFails(read(patient,conversation));await assertFails(read(patient,history));
      await assertFails(read(dbFor('replacement'),history));
      await assertFails(setDoc(doc(patient,conversation+'/messages/new'),{text:'fixture',senderUid:'patient',type:'text',createdAt:serverTimestamp(),createdAtIso:'2026-01-01'}));
      await assertFails(patch(patient,conversation,{'readAtBy.patient':serverTimestamp()}));
      await setFixture('clients/security',{authUid:'patient',coachId:'coach-b',sharedWith:['coach-a']});
      await assertFails(read(professional,history));await assertFails(read(patient,history));
      await setFixture('clients/security',{coachId:'coach-a'});
      await setFixture('users/coach-a',{role:'particulier',linkedClientId:'security'});
      await assertFails(read(professional,history));
      await setFixture('users/coach-a',{role:'coach',linkedClientId:null});
      await setFixture('users/patient',{disabledByClub:true});await assertFails(read(patient,history));
      await assertFails(patch(patient,'users/patient',{disabledByClub:false}));
      await assertFails(patch(patient,'clients/security',{professionalIds:['coach-a','coach-b']}));
      await setFixture('users/patient',{disabledByClub:false});await assertSucceeds(read(patient,history));
    });
    await test('revocation record is server-owned and old authentication time cannot survive release', async()=>{
      const key='messagingRevocations/patient', history='conversations/security__coach-a/messages/first';
      const old=dbFor('patient',{auth_time:100}), fresh=dbFor('patient',{auth_time:102});
      await assertFails(setDoc(doc(old,key),{blocked:false,revokedAt:Timestamp.fromMillis(0)}));
      await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),key),{blocked:true,revokedAt:Timestamp.fromMillis(101100)}));
      await assertFails(deleteDoc(doc(old,key)));await assertFails(read(old,key));await assertFails(read(old,history));
      await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),key),{blocked:false}));
      await assertFails(read(old,history));await assertSucceeds(read(fresh,history));
      await env.withSecurityRulesDisabled(ctx=>deleteDoc(doc(ctx.firestore(),key)));
    });
    await test('revoked admin cannot delete a conversation or clear the protected marker', async()=>{
      const key='messagingRevocations/admin', target='conversations/admin-delete-test';
      const old=dbFor('admin',{auth_time:100}), fresh=dbFor('admin',{auth_time:102});
      await env.withSecurityRulesDisabled(async ctx=>{
        await setDoc(doc(ctx.firestore(),key),{blocked:true,revokedAt:Timestamp.fromMillis(101100)});
        await setDoc(doc(ctx.firestore(),target),{fixture:true});
      });
      await assertFails(deleteDoc(doc(old,target)));
      await assertFails(deleteDoc(doc(old,key)));
      await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),key),{blocked:false}));
      await assertFails(deleteDoc(doc(old,target)));
      await assertSucceeds(deleteDoc(doc(fresh,target)));
      await env.withSecurityRulesDisabled(ctx=>deleteDoc(doc(ctx.firestore(),key)));
    });
    await test('nullable links do not expose unrelated sessions', () => assertFails(read(dbFor('assigned-reader'), 'sessions/unlinked-null')));
    await test('client can consult professional appointments', () => assertSucceeds(read(dbFor('patient'), 'sessions/pro-planned')));
    await test('client cannot move professional appointments', () => assertFails(patch(dbFor('patient'), 'sessions/pro-planned', {start:3, end:4})));
    await test('client cannot change assigned appointment status', () => assertFails(patch(dbFor('patient'), 'sessions/pro-planned', {status:'validée'})));
    await test('client cannot remove professional ownership', () => assertFails(patch(dbFor('patient'), 'sessions/pro-planned', {coachId:null, createdBy:'patient'})));
    await test('client cannot delete professional appointments', () => assertFails(deleteDoc(doc(dbFor('patient'), 'sessions/pro-planned'))));
    await test('client cannot move club appointments', () => assertFails(patch(dbFor('patient'), 'sessions/club-planned', {start:3})));
    await test('professional retains appointment editing', () => assertSucceeds(patch(dbFor('coach-a'), 'sessions/pro-planned', {start:3, end:4})));
    await test('client can move a personal session', () => assertSucceeds(patch(dbFor('patient'), 'sessions/personal', {start:3, end:4})));
    await test('client cannot assign a professional to a personal session', () => assertFails(patch(dbFor('patient'), 'sessions/personal', {coachId:'coach-a'})));
    await test('client can delete a personal session', () => assertSucceeds(deleteDoc(doc(dbFor('patient'), 'sessions/personal'))));

    await test('independent coach cannot read another null-club client', () => assertFails(read(dbFor('coach-a'), 'clients/foreign')));
    await test('independent coach cannot update another null-club client', () => assertFails(patch(dbFor('coach-a'), 'clients/foreign')));
    await test('empty club identifiers never confer membership', () => assertFails(read(dbFor('empty-a'), 'clients/empty-club')));
    await test('same nonempty club retains client access', () => assertSucceeds(read(dbFor('club-a'), 'clients/club-client')));
    await test('profile club alone cannot retain SDK access after membership revocation', async () => {
      const setFixture=(key,data)=>env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),key),data,{merge:true}));
      await setFixture('clubs/club-one/members/club-a',{status:'removed'});
      await assertFails(read(dbFor('club-a'),'clients/club-client'));
      await setFixture('clubs/club-one/members/club-a',{status:'active'});
      await assertSucceeds(read(dbFor('club-a'),'clients/club-client'));
    });
    await test('different clubs remain isolated', () => assertFails(read(dbFor('club-other'), 'clients/club-client')));
    await test('owner coach retains access to independent client', () => assertSucceeds(read(dbFor('coach-a'), 'clients/owned-client')));
    await test('owner coach can update independent client', () => assertSucceeds(patch(dbFor('coach-a'), 'clients/owned-client', { notes: 'updated' })));
    await test('same club coach can update club client', () => assertSucceeds(patch(dbFor('club-a'), 'clients/club-client', { notes: 'updated' })));
    await test('client retains access to own dossier', () => assertSucceeds(read(dbFor('patient'), 'clients/owned-client')));
    await test('client can update own ordinary profile fields', () => assertSucceeds(patch(dbFor('patient'), 'clients/owned-client', { notes: 'own update' })));
    await test('owner coach can plan training cycles', () => assertSucceeds(patch(dbFor('coach-a'), 'clients/owned-client', { trainingPlan: { start: '2026-09-11', cycles: [], revision: 1 } })));
    await test('client cannot edit coach cycle planning', () => assertFails(patch(dbFor('patient'), 'clients/owned-client', { trainingPlan: { cycles: [] } })));
    await test('client cannot enable automatic subscription cycles', () => assertFails(patch(dbFor('patient'), 'clients/owned-client', { subscriptionCycle: {enabled:true} })));
    await test('client cannot extend subscription cycle access', () => assertFails(patch(dbFor('patient'), 'clients/owned-client', { subscriptionAccessUntil: '2099-01-01' })));
    await test('owner coach can select sport follow view', () => assertSucceeds(patch(dbFor('coach-a'), 'clients/owned-client', { sportFollowView: 'programs' })));
    await test('client cannot change coach sport follow view', () => assertFails(patch(dbFor('patient'), 'clients/owned-client', { sportFollowView: 'cycles' })));
    await test('foreign coach cannot change sport follow view', () => assertFails(patch(dbFor('coach-b'), 'clients/owned-client', { sportFollowView: 'cycles' })));
    await test('foreign coach cannot edit cycle planning', () => assertFails(patch(dbFor('coach-b'), 'clients/owned-client', { trainingPlan: { cycles: [] } })));
    await test('anonymous client read refused', () => assertFails(read(anon, 'clients/owned-client')));
    await test('anonymous public program read remains allowed', () => assertSucceeds(read(anon, 'programmes/public')));
    await test('anonymous public program modification refused', () => assertFails(patch(anon, 'programmes/public')));
    await test('unrelated authenticated user cannot edit public program', () => assertFails(patch(dbFor('patient'), 'programmes/public')));
    await test('independent coach cannot edit another public model', () => assertFails(patch(dbFor('coach-a'), 'programmes/public')));
    await test('owner coach can edit public model', () => assertSucceeds(patch(dbFor('coach-b'), 'programmes/public')));
    await test('owner coach can edit private model', () => assertSucceeds(patch(dbFor('coach-a'), 'programmes/private')));
    await test('active coach can check a nonexistent model ID before create-only transaction', () => assertSucceeds(read(dbFor('coach-a'), 'programmes/new-random-id')));
    await test('anonymous cannot probe a nonexistent private model', () => assertFails(read(anon, 'programmes/new-random-id')));
    await test('particulier cannot probe a nonexistent private model', () => assertFails(read(dbFor('patient'), 'programmes/new-random-id')));
    await test('missing-document exception does not expose an existing foreign model', () => assertFails(read(dbFor('coach-b'), 'programmes/private')));
    await test('read-only assignee can read assigned root model', () => assertSucceeds(read(dbFor('assigned-reader'), 'programmes/assigned')));
    await test('read-only assignee cannot modify root model', () => assertFails(patch(dbFor('assigned-reader'), 'programmes/assigned')));
    await test('client can update own assigned copy', () => assertSucceeds(patch(dbFor('patient'), 'clients/owned-client/programmes/copy', { progression: 1 })));
    await test('coach progression decisions stay protected while the client can switch automatic progression freely', async () => {
      const path = 'clients/owned-client/programmes/assisted';
      const owner = dbFor('coach-a'), patient = dbFor('patient');
      const clientRef = doc(patient, path);
      const mode = { options: { progressionMode: 'assisted' } };
      const audit = { alertId: 'fixture' };
      const reviews = { progressionReviews: { '0': { completionId: 'fixture' } } };
      for (const data of [mode, reviews, { lastCopilotAdjustment: audit }, { lastRadarAdjustment: audit }]) {
        await assertFails(setDoc(clientRef, data));
      }
      await assertSucceeds(setDoc(doc(owner, path), mode));
      await assertFails(patch(dbFor('coach-b'), path, reviews));
      await assertFails(patch(dbFor('assigned-reader'), path, { auto_suivi: true }));
      await assertFails(setDoc(doc(dbFor('nutrition-only'), 'clients/nutrition-owned/programmes/p'), mode));
      await assertFails(setDoc(doc(dbFor('expired'), 'clients/expired-client/programmes/p'), mode));
      await assertSucceeds(setDoc(doc(dbFor('trial'), 'clients/trial-client/programmes/p'), mode));
      await assertSucceeds(patch(owner, path, { 'options.progressionMode': 'manual' }));
      await assertSucceeds(patch(dbFor('admin'), path, mode));
      for (const data of [
        { 'options.progressionMode': 'manual' }, { 'options.progressionMode': deleteField() },
        { options: null }, { options: { auto_suivi: true } }, { options: deleteField() },
        reviews, { lastRadarAdjustment: audit }, { lastCopilotAdjustment: audit },
      ]) await assertFails(patch(patient, path, data));
      await assertFails(setDoc(clientRef, { options: { progressionMode: 'auto' } }, { merge: true }));
      await assertFails(setDoc(clientRef, { sessions: [] }));
      await assertFails(deleteDoc(clientRef));
      await assertSucceeds(patch(owner, path, { ...reviews, lastCopilotAdjustment: audit, lastRadarAdjustment: audit }));
      await assertFails(patch(patient, path, { 'progressionReviews.0.completionId': 'other' }));
      await assertFails(patch(patient, path, { lastRadarAdjustment: deleteField() }));
      await assertFails(patch(patient, path, { lastCopilotAdjustment: deleteField() }));
      for (const enabled of [true, false]) {
        await assertSucceeds(patch(patient, path, {
          auto_suivi: enabled, 'options.auto_suivi': enabled, autoProgressionEnabled: enabled,
        }));
        const data = (await read(patient, path)).data();
        assert.equal(data.options.progressionMode, 'assisted');
        assert.equal(data.auto_suivi, enabled);
      }
      await assertSucceeds(patch(patient, path, { sessions: [], lastAutoProgression: { changedCount: 1 } }));
      for (const collectionName of ['sessionsEffectuees', 'difficulté_notes']) {
        const child = path + '/' + collectionName + '/fixture';
        await assertSucceeds(setDoc(doc(patient, child), { rating: 2 }));
        await assertSucceeds(read(owner, child));
        await assertFails(read(dbFor('coach-b'), child));
      }
      await assertSucceeds(deleteDoc(doc(owner, path)));
      await assertSucceeds(setDoc(clientRef, { options: null, auto_suivi: false }));
      await assertSucceeds(patch(patient, path, { options: { auto_suivi: true } }));
      await assertFails(patch(patient, path, mode));
      await assertSucceeds(deleteDoc(clientRef));
    });
    await test('verified admin can edit root model', () => assertSucceeds(patch(dbFor('admin'), 'programmes/public')));
    await test('unverified admin cannot edit root model', () => assertFails(patch(dbFor('admin', { email_verified: false }), 'programmes/public')));
    for (const link of [undefined, null, '', 'new-user']) {
      await test(`self profile accepts legitimate initial link ${String(link)}`, async () => {
        await env.withSecurityRulesDisabled(context => context.firestore().doc('users/new-user').delete());
        const value = ownProfile(link === undefined ? {} : { linkedClientId: link });
        await assertSucceeds(setDoc(doc(dbFor('new-user'), 'users/new-user'), value));
      });
    }
    await test('new user cannot claim a foreign existing client', () => assertFails(setDoc(doc(dbFor('attacker'), 'users/attacker'), ownProfile({ linkedClientId: 'foreign' }))));
    await test('new user cannot preclaim a nonexistent client', () => assertFails(setDoc(doc(dbFor('attacker'), 'users/attacker'), ownProfile({ linkedClientId: 'nonexistent' }))));
    await test('matching email alone cannot grant a client link', () => assertFails(setDoc(doc(dbFor('new-email-user', { email: 'new-user@example.invalid' }), 'users/new-email-user'), ownProfile({ linkedClientId: 'unlinked' }))));
    await test('server-linked legacy client identity can seed its user', () => assertSucceeds(setDoc(doc(dbFor('legacy-user'), 'users/legacy-user'), ownProfile({ linkedClientId: 'legacy' }))));
    await test('initial profile cannot invent a paid purchase flag', () => assertFails(setDoc(doc(dbFor('fake-purchase'), 'users/fake-purchase'), ownProfile({ hasPurchasedCustomProgram: true }))));
    await test('initial profile cannot invent the server subscription creation timestamp', () => assertFails(setDoc(doc(dbFor('fake-created'), 'users/fake-created'), ownProfile({ stripeSubscriptionCreatedAt: 1 }))));
    await test('client cannot alter the server subscription ordering field', () => assertFails(patch(dbFor('patient'), 'users/patient', { stripeSubscriptionCreatedAt: 1 })));
    await test('client cannot alter server billing and automatic delivery controls', async () => {
      for (const value of [{ deliveryMode: 'legacy' }, { abonnementActif: true }, { dernierProgrammeGenere: new Date(0) }]) await assertFails(patch(dbFor('patient'), 'clients/owned-client', value));
    });
    await test('initial client profile cannot invent automatic delivery controls', async () => {
      for (const value of [{ deliveryMode: 'legacy' }, { abonnementActif: true }, { dernierProgrammeGenere: new Date(0) }]) await assertFails(setDoc(doc(dbFor('fake-billing'), 'clients/fake-billing'), { uid: 'fake-billing', role: 'particulier', ...value }));
    });
    await test('coach can still provision a safe client user profile', () => assertSucceeds(setDoc(doc(dbFor('coach-a'), 'users/coach-provisioned'), { role: 'particulier', linkedClientId: 'coach-provisioned', hasActiveSubscription: false })));
    await test('coach cannot seed a server subscription ordering field', () => assertFails(setDoc(doc(dbFor('coach-a'), 'users/coach-fake-created'), { role: 'particulier', linkedClientId: 'coach-fake-created', hasActiveSubscription: false, stripeSubscriptionCreatedAt: 1 })));
    for (const collection of ['checkout_program_requests', 'stripe_subscription_sync', 'session_email_deliveries', 'subscription_cycle_jobs']) {
      await test(`client cannot read or forge private server records in ${collection}`, async () => {
        await assertFails(read(dbFor('patient'), `${collection}/private`));
        await assertFails(patch(dbFor('patient'), `${collection}/private`, { forged: true }));
        await assertFails(setDoc(doc(dbFor('patient'), collection, 'forged'), { uid: 'patient' }));
      });
    }
    await test('client cannot change established identity link', () => assertFails(patch(dbFor('patient'), 'users/patient', { linkedClientId: 'foreign' })));
    await test('valid professional trial retains nutrition access', () => assertSucceeds(read(dbFor('trial'), 'clients/trial-client/nutrition_assessments/bilan')));
    await test('valid professional trial can write nutrition', () => assertSucceeds(patch(dbFor('trial'), 'clients/trial-client/nutrition_assessments/bilan', { notes: 'updated' })));
    await test('expired professional trial cannot read nutrition', () => assertFails(read(dbFor('expired'), 'clients/expired-client/nutrition_assessments/bilan')));
    await test('client can read shared nutrition', () => assertSucceeds(read(dbFor('patient'), 'clients/owned-client/nutrition_assessments/shared')));
    await test('client cannot read private nutrition', () => assertFails(read(dbFor('patient'), 'clients/owned-client/nutrition_assessments/private')));
    await test('unverified professional can create pending profile', () => assertSucceeds(setDoc(doc(dbFor('new-pro', { email_verified: false }), 'users/new-pro'), { ...coach(null), accountType: 'pro', clubRole: '', subscriptionStatus: 'pending_verification', emailVerificationRequired: true, emailVerified: false })));
    await test('verified professional can create valid trial', () => assertSucceeds(setDoc(doc(dbFor('google-pro'), 'users/google-pro'), { ...coach(null), accountType: 'pro', clubRole: '', subscriptionStatus: 'trialing', trialEndsAt: Timestamp.fromMillis(Date.now() + 14 * 86_400_000) })));
    await test('client signup may atomically create its own user and client profiles', async () => {
      const uid = 'signup-client', db = dbFor(uid, { email_verified: false }), batch = writeBatch(db);
      batch.set(doc(db, 'users', uid), ownProfile({ email: `${uid}@example.invalid`, emailVerificationRequired: true, emailVerified: false }));
      batch.set(doc(db, 'clients', uid), { uid, authUid: uid, linkedUserId: uid, accountUid: uid, role: 'particulier', firstName: 'Synthetic', lastName: 'Client' });
      await assertSucceeds(batch.commit());
      assert.equal((await assertSucceeds(read(db, `clients/${uid}`))).data().uid, uid);
    });
    await test('club signup may atomically create pending owner profile, club and membership', async () => {
      const uid = 'signup-club', db = dbFor(uid, { email_verified: false }), batch = writeBatch(db);
      batch.set(doc(db, 'users', uid), { ...coach(uid), accountType: 'club_owner', clubRole: 'owner', subscriptionStatus: 'pending_verification', emailVerificationRequired: true, emailVerified: false });
      batch.set(doc(db, 'clubs', uid), { ownerUid: uid, name: 'Synthetic club', status: 'pending_verification' });
      batch.set(doc(db, 'clubs', uid, 'members', uid), { uid, role: 'owner', status: 'active' });
      await assertSucceeds(batch.commit());
      assert.equal((await assertSucceeds(read(db, `users/${uid}`))).data().accountType, 'club_owner');
    });
    await test('real create-only model transaction succeeds and retries with the same ID', async () => {
      const db = dbFor('coach-a');
      const create = createProgramCreationOperation({ db, payload: { createdBy: 'coach-a', coachId: 'coach-a', clubId: null, visibility: 'private', isActive: true, title: 'Transactional model', sessions: [] }, editVersion: 7 });
      const first = await assertSucceeds(create());
      await assertSucceeds(patch(db, `programmes/${first.id}`, { title: 'Newer edit' }));
      const retry = await assertSucceeds(create());
      assert.equal(retry.id, first.id);
      assert.equal((await read(db, `programmes/${first.id}`)).data().title, 'Newer edit');
    });
    await test('real assignment transaction atomically writes copy, client and model with no duplicate', async () => {
      const db = dbFor('coach-a');
      const assign = createProgramAssignmentOperation({ db, clientId: 'owned-client', programId: 'private', coachId: 'coach-a', updateTemplate: true, loadProgram: async transaction => (await transaction.get(doc(db, 'programmes/private'))).data() });
      const assignedId = await assertSucceeds(assign());
      assert.equal(await assertSucceeds(assign()), assignedId);
      assert.equal((await read(db, 'clients/owned-client')).data().currentProgramme, assignedId);
      assert.equal((await read(db, `clients/owned-client/programmes/${assignedId}`)).data().fromTemplateId, 'private');
      assert.deepEqual((await read(db, 'programmes/private')).data().assignedClientIds, ['owned-client']);
    });
    await test('real assignment transaction to another coach client is denied atomically', async () => {
      const db = dbFor('coach-a');
      const assign = createProgramAssignmentOperation({ db, clientId: 'foreign', programId: 'private', coachId: 'coach-a', updateTemplate: true, loadProgram: async transaction => (await transaction.get(doc(db, 'programmes/private'))).data() });
      await assertFails(assign());
      assert.deepEqual((await read(db, 'programmes/private')).data().assignedClientIds, ['owned-client']);
    });
    await test('statistics measurement mirrors save atomically with client permissions',async()=>{
      const db=dbFor('patient');
      const batch=writeBatch(db);
      const metric={date:'2026-09-21',poids:70,clientId:'owned-client',userId:'patient'};
      batch.set(doc(db,'clients/owned-client/measurements/stats-check'),metric);
      batch.set(doc(db,'users/patient/measurements/stats-check'),metric);
      await assertSucceeds(batch.commit());
      assert.equal((await read(db,'clients/owned-client/measurements/stats-check')).data().poids,70);
    });
    console.log(`Firestore emulator security regression: ${passed} passed; no production resource used.`);
  } finally { await env.cleanup(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
