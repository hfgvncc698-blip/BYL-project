import { canonicalSharedClientFields, sharedClientFieldPatch } from '../../backend/utils/sharedClientFields.mjs';
const fields = ['firstName','lastName','birthDate','gender','preferredLang','heightCm','weightKg'];
const aliases = {firstName:['firstName','prenom'],lastName:['lastName','nom'],birthDate:['birthDate','dateNaissance'],gender:['gender','sexe','sex'],preferredLang:['preferredLang','langue','language','lang'],heightCm:['heightCm','taille','height'],weightKg:['weightKg','poids','weight']};
export function selfClientProfilePatch({baseline,current,draft,dirtyFields}) {
  const selected = Object.fromEntries(fields.filter(field=>dirtyFields.includes(field)).map(field=>[field,draft[field]]));
  const {patch,expectedFields} = sharedClientFieldPatch(baseline,selected);
  const actual = canonicalSharedClientFields(current);
  const conflicts = Object.keys(patch).filter(field=>actual[field] !== expectedFields[field]);
  if (conflicts.length) throw Object.assign(new Error('client-profile-conflict'),{code:'client-profile-conflict',fields:conflicts});
  const result = {};
  for (const [field,value] of Object.entries(patch)) for (const alias of aliases[field]) result[alias]=value;
  if ('firstName' in patch || 'lastName' in patch) {
    const next={...actual,...patch};result.displayName=[next.firstName,next.lastName].filter(Boolean).join(' ');
  }
  if ('preferredLang' in patch) {
    result['settings.defaultLanguage']=patch.preferredLang;
    result['settings.langCode']=patch.preferredLang;
  }
  return {patch:result,profile:{...actual,...patch}};
}
export async function saveSelfClientProfile({db,runTransaction,doc,serverTimestamp,uid,clientId,baseline,draft,dirtyFields,clientExtras={},userExtras={}}) {
  const clientRef=doc(db,'clients',clientId),userRef=doc(db,'users',uid);
  return runTransaction(db,async transaction=>{
    const [clientSnap,userSnap]=await Promise.all([transaction.get(clientRef),transaction.get(userRef)]);
    if (!clientSnap.exists() || !userSnap.exists()) throw new Error('client-profile-not-resolved');
    const client=clientSnap.data(),user=userSnap.data();
    const links=[client.linkedUserId,client.accountUid,client.authUid,client.uid].filter(Boolean);
    if ((links.length ? links.some(id=>id!==uid) : clientId!==uid) || (user.linkedClientId && user.linkedClientId!==clientId)) throw new Error('client-profile-not-resolved');
    const {patch,profile}=selfClientProfilePatch({baseline,current:client,draft,dirtyFields});
    transaction.update(clientRef,{...clientExtras,...patch,updatedAt:serverTimestamp()});
    transaction.update(userRef,{...userExtras,...patch,updatedAt:serverTimestamp()});
    return profile;
  });
}
