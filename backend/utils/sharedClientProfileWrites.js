// Client profile writes. No Auth call is made inside a retried transaction.
const FIELDS = ['firstName','lastName','birthDate','gender','preferredLang','heightCm','weightKg'];
const error = (code, status = 409, extra = {}) => Object.assign(new Error(code), {status, code, ...extra});
const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
const linkedUid = client => client.linkedUserId || client.accountUid || client.authUid || client.uid || '';
function profilePatch(fields) {
  const patch = {};
  const aliases = {firstName:['firstName','prenom'],lastName:['lastName','nom'],birthDate:['birthDate','dateNaissance'],gender:['gender','sexe','sex'],preferredLang:['preferredLang','langue','language','lang'],heightCm:['heightCm','taille','height'],weightKg:['weightKg','poids','weight'],email:['email','emailLower']};
  for (const [field,value] of Object.entries(fields)) for (const key of aliases[field] || []) patch[key] = value;
  if (own(fields,'preferredLang')) patch.settings = {defaultLanguage:fields.preferredLang,langCode:fields.preferredLang};
  return patch;
}
function createSharedClientProfileWrites({db, auth, canonical, authorize, timestamp, beforeAuthUpdate}) {
  const clientRef = id => db.collection('clients').doc(id);
  const userRef = id => db.collection('users').doc(id);
  const receiptRef = uid => db.collection('clientEmailOperations').doc(uid);
  async function readScope(tx, actorId, clientId) {
    const [actorSnap, clientSnap] = await Promise.all([tx.get(userRef(actorId)),tx.get(clientRef(clientId))]);
    if (!actorSnap.exists || !clientSnap.exists) throw error('client-not-found',404);
    const client = clientSnap.data(), actor = actorSnap.data();
    authorize(actor,client);
    const uid = linkedUid(client);
    if (new Set([client.linkedUserId,client.accountUid,client.authUid,client.uid].filter(Boolean)).size > 1) throw error('linked-user-mismatch',403);
    let user = null;
    if (uid) {
      const snap = await tx.get(userRef(uid));
      if (!snap.exists) throw error('linked-user-missing');
      user = snap.data();
      if (['admin','coach','club'].includes(String(user.role || '').toLowerCase()) || user.accountType === 'club_owner' || user.accountType === 'club_member' || (user.linkedClientId && user.linkedClientId !== clientId)) throw error('linked-user-mismatch',403);
      if (uid === actorId) throw error('linked-user-mismatch',403);
    }
    return {client,user,uid};
  }
  function compare(client, expected, fields) {
    const actual = canonical(client);
    const normalized = canonical(expected);
    const conflicts = fields.filter(field => !own(expected,field) || actual[field] !== normalized[field]);
    if (conflicts.length) throw error('client-profile-conflict',409,{fields:conflicts});
  }
  function writeProfiles(tx, clientId, scope, fields) {
    const patch = profilePatch(fields);
    if (own(fields,'firstName') || own(fields,'lastName')) {
      const merged = canonical({...scope.client,...patch});
      patch.displayName = [merged.firstName,merged.lastName].filter(Boolean).join(' ');
    }
    patch.updatedAt = timestamp();
    tx.set(clientRef(clientId),patch,{merge:true});
    if (scope.uid) tx.set(userRef(scope.uid),patch,{merge:true});
    return canonical({...scope.client,...patch});
  }
  async function patchProfile({actorId,clientId,body}) {
    const fields = FIELDS.filter(field => own(body,field));
    if (!fields.length || own(body,'email')) throw error('client-profile-fields-invalid',400);
    const normalized = canonical(body);
    const values = Object.fromEntries(fields.map(field=>[field,normalized[field]]));
    return db.runTransaction(async tx => {
      const scope = await readScope(tx,actorId,clientId);
      compare(scope.client,body.expectedFields,fields);
      return {ok:true,clientId,profile:writeProfiles(tx,clientId,scope,values)};
    });
  }
  async function pendingEmail({actorId,clientId}) {
    return db.runTransaction(async tx => {
      const scope = await readScope(tx,actorId,clientId);
      if (!scope.uid) return {ok:true,operation:null};
      const snap = await tx.get(receiptRef(scope.uid));
      const value = snap.exists ? snap.data() : null;
      if (!value) return {ok:true,operation:null};
      if (value.actorId !== actorId || value.clientId !== clientId) {
        if (!['complete','rejected'].includes(value.status)) throw error('client-email-operation-owned-by-another-actor');
        return {ok:true,operation:null};
      }
      return {ok:true,operation:{emailOperationId:value.operationId,email:value.target,expectedEmail:value.expected,status:value.status}};
    });
  }
  async function patchEmail({actorId,clientId,body}) {
    const operationId = body.emailOperationId;
    if (typeof operationId !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(operationId) || FIELDS.some(field=>own(body,field)) || !own(body.expectedFields,'email')) throw error('client-email-operation-invalid',400);
    const target = canonical({email:body.email}).email;
    const expected = canonical({email:body.expectedFields.email}).email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) throw error('valid-email-required',400);
    const reservation = await db.runTransaction(async tx => {
      const scope = await readScope(tx,actorId,clientId);
      if (!scope.uid) throw error('linked-user-required');
      const ref = receiptRef(scope.uid), snap = await tx.get(ref);
      const duplicates = await tx.get(db.collection('clients').where('emailLower','==',target).limit(5));
      if (duplicates.docs.some(doc => doc.id !== clientId && linkedUid(doc.data()) !== scope.uid)) throw error('client-email-already-used');
      const previous = snap.exists ? snap.data() : null;
      if (previous?.operationId === operationId) {
        if (previous.actorId !== actorId || previous.clientId !== clientId || previous.expected !== expected || previous.target !== target) throw error('client-email-operation-mismatch');
        const current = canonical(scope.client).email;
        if (![expected,target].includes(current) || (previous.status === 'complete' && current !== target)) throw error('client-profile-conflict',409,{fields:['email']});
        if (previous.status === 'rejected') tx.set(ref,{status:'pending'},{merge:true});
        return {uid:scope.uid,complete:previous.status === 'complete',profile:canonical(scope.client)};
      }
      if (previous && !['complete','rejected'].includes(previous.status)) throw error('client-email-operation-in-progress');
      compare(scope.client,{email:expected},['email']);
      tx.set(ref,{operationId,actorId,clientId,expected,target,status:'pending',createdAt:timestamp()});
      return {uid:scope.uid,complete:false};
    });
    if (reservation.complete) return {ok:true,clientId,profile:reservation.profile,emailOperationId:operationId};
    let authAttempted = false;
    try {
      const current = await auth.getUser(reservation.uid);
      const currentEmail = canonical({email:current.email}).email;
      if (![expected,target].includes(currentEmail)) throw error('client-email-auth-conflict');
      let duplicate;
      try { duplicate = await auth.getUserByEmail(target); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
      if (duplicate && duplicate.uid !== reservation.uid) throw error('email-belongs-to-another-account');
      if (currentEmail !== target) {
        await beforeAuthUpdate(reservation.uid);
        authAttempted = true;
        await auth.updateUser(reservation.uid,{email:target,emailVerified:false});
      } else authAttempted = true;
      return await db.runTransaction(async tx => {
        const scope = await readScope(tx,actorId,clientId);
        if (scope.uid !== reservation.uid) throw error('linked-user-mismatch');
        const ref = receiptRef(scope.uid), snap = await tx.get(ref), receipt = snap.data();
        if (receipt?.operationId !== operationId || receipt.actorId !== actorId) throw error('client-email-operation-mismatch');
        if (![expected,target].includes(canonical(scope.client).email)) throw error('client-profile-conflict',409,{fields:['email']});
        const profile = writeProfiles(tx,clientId,scope,{email:target});
        tx.set(ref,{status:'complete',completedAt:timestamp()},{merge:true});
        return {ok:true,clientId,profile,emailOperationId:operationId};
      });
    } catch (cause) {
      if (!authAttempted && ['email-belongs-to-another-account','client-email-auth-conflict'].includes(cause.code)) {
        await db.runTransaction(async tx => {
          const ref = receiptRef(reservation.uid), snap = await tx.get(ref);
          if (snap.data()?.operationId === operationId && snap.data()?.status === 'pending') tx.set(ref,{status:'rejected'},{merge:true});
        });
        throw cause;
      }
      throw error('client-email-update-pending',503,{emailOperationId:operationId,retryable:true,causeCode:cause.code || 'email-update-failed'});
    }
  }
  return {patchProfile,patchEmail,pendingEmail};
}
module.exports = {createSharedClientProfileWrites};
