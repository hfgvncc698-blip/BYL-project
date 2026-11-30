export const SHARED_CLIENT_FIELDS = Object.freeze(['firstName','lastName','email','birthDate','gender','preferredLang','heightCm','weightKg']);
const aliases = {
  firstName:['firstName','prenom'], lastName:['lastName','nom'], email:['email','emailLower'],
  birthDate:['birthDate','dateNaissance'], gender:['gender','sexe'], preferredLang:['preferredLang','langue','language','lang'],
  heightCm:['heightCm','taille','height'], weightKg:['weightKg','poids','weight'],
};
const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
function read(profile, field) {
  for (const key of aliases[field]) if (own(profile,key)) return {present:true,value:profile[key]};
  if (field==='preferredLang') for (const key of ['langCode','defaultLanguage']) if (own(profile.settings,key)) return {present:true,value:profile.settings[key]};
  return {present:false,value:undefined};
}
export function sharedClientFieldPresent(profile, field) { return read(profile || {},field).present; }
function language(value) {
  const raw=String(value ?? '').trim().toLowerCase();
  if (!raw) return '';
  const short=raw.split(/[-_]/)[0];
  if (['fr','en','de','it','es','ru','ar'].includes(short)) return short;
  const names={fr:['français','francais','french'],en:['english','anglais'],de:['deutsch','allemand'],it:['italiano','italien'],es:['español','espanol','espagnol'],ru:['русский','russe'],ar:['العربية','arabic','arabe']};
  return Object.keys(names).find(code=>names[code].includes(raw)) || raw;
}
function dateInput(value) {
  if (value==null || value==='') return '';
  if (typeof value==='string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0,10);
  const date=value?.toDate?.() ?? new Date(value?.seconds != null ? value.seconds*1000 : value?._seconds != null ? value._seconds*1000 : value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0,10) : '';
}
export function normalizeSharedClientField(field,value) {
  if (field==='heightCm' || field==='weightKg') {
    if (value==null || String(value).trim()==='') return null;
    const number=Number(String(value).replace(',','.'));
    return Number.isFinite(number) ? number : null;
  }
  if (field==='birthDate') return dateInput(value);
  if (field==='preferredLang') return language(value);
  const text=String(value ?? '').trim();
  if (field==='email') return text.toLowerCase();
  if (field==='gender') {
    if (['m','male','homme','masculin'].includes(text.toLowerCase())) return 'Homme';
    if (['f','female','femme','feminin','féminin'].includes(text.toLowerCase())) return 'Femme';
  }
  return text;
}
export function canonicalSharedClientFields(profile = {}) {
  return Object.fromEntries(SHARED_CLIENT_FIELDS.map(field=>[field,normalizeSharedClientField(field,read(profile,field).value)]));
}
export function sharedClientFieldPatch(baseline = {}, draft = {}) {
  const normalized=canonicalSharedClientFields(baseline),patch={},expectedFields={};
  for (const field of SHARED_CLIENT_FIELDS) {
    if (!own(draft,field)) continue;
    const value=normalizeSharedClientField(field,draft[field]);
    if (Object.is(value,normalized[field])) continue;
    patch[field]=value;expectedFields[field]=normalized[field];
  }
  return {patch,expectedFields};
}
