import { apiFetch } from './api';
import { canonicalSharedClientFields } from './sharedClientFields';
import { tabSessionStorage } from './privateStorage';

// Only explicit differences enter PATCH; email is never part of an autosave.
export async function saveSharedClientFields({ clientId, baseline, draft = {}, extraPatch = {}, explicitEmail = false, forceEmail = false, request = apiFetch, onProfileSaved }) {
  const path = `/clubs/clients/${encodeURIComponent(clientId)}`;
  const base = canonicalSharedClientFields(baseline || {});
  const next = canonicalSharedClientFields({ ...base, ...draft });
  const fields = Object.keys(base).filter(key => key !== 'email' && Object.hasOwn(draft, key) && !Object.is(base[key], next[key]));
  let result = { ok: true, profile: base };
  if (Object.keys(extraPatch).length) {
    result = await request(path, { method: 'PATCH', body: JSON.stringify(extraPatch) });
  }
  if (fields.length) {
    result = await request(path, { method: 'PATCH', body: JSON.stringify({
      ...Object.fromEntries(fields.map(key => [key, next[key]])),
      expectedFields: Object.fromEntries(fields.map(key => [key, base[key]])),
    }) });
    onProfileSaved?.(result.profile || { ...base, ...Object.fromEntries(fields.map(key => [key, next[key]])) });
  }
  if (explicitEmail && Object.hasOwn(draft, 'email')) {
    const recovery = await request(`${path}/email-operation`);
    const operation = recovery.operation;
    if (operation && operation.email !== next.email && !['complete','rejected'].includes(operation.status)) {
      throw Object.assign(new Error('client-email-update-pending'), { data: { error: 'client-email-update-pending' } });
    }
    const resume = operation?.status === 'pending' && operation.email === next.email;
    if (base.email === next.email && !resume) {
      if (forceEmail) return {...result, ...await request(path, {method:'PATCH', body:JSON.stringify({sendActivationEmail:true})})};
      return result;
    }
    const expectedEmail = resume ? operation.expectedEmail : base.email;
    const key = `shared-client-email:${clientId}:${expectedEmail}:${next.email}`;
    const reusable = operation && operation.email === next.email && operation.expectedEmail === expectedEmail;
    const operationId = reusable ? operation.emailOperationId : (tabSessionStorage.getItem(key) || crypto.randomUUID());
    tabSessionStorage.setItem(key, operationId);
    result = await request(path, { method: 'PATCH', body: JSON.stringify({ email: next.email,
      expectedFields: { email: expectedEmail }, emailOperationId: operationId,
    }) });
    onProfileSaved?.(result.profile || { ...base, ...next });
    tabSessionStorage.removeItem(key);
  }
  if (forceEmail) {
    const delivery = await request(path, { method: 'PATCH', body: JSON.stringify({ sendActivationEmail: true }) });
    result = { ...result, ...delivery };
  }
  return result;
}

// One bounded check when an explicit editor opens; no polling or mail delivery.
export async function loadPendingSharedEmail(clientId, request = apiFetch) {
  const result = await request(`/clubs/clients/${encodeURIComponent(clientId)}/email-operation`);
  return result.operation?.status === 'pending' ? result.operation : null;
}
