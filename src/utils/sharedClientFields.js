export { SHARED_CLIENT_FIELDS, canonicalSharedClientFields, normalizeSharedClientField, sharedClientFieldPatch, sharedClientFieldPresent } from '../../backend/utils/sharedClientFields.mjs';
import { canonicalSharedClientFields, sharedClientFieldPresent, sharedClientFieldPatch } from '../../backend/utils/sharedClientFields.mjs';

export const NUTRITION_SHARED_PATHS = Object.freeze({prenom:'firstName',nom:'lastName',email:'email',dateNaissance:'birthDate',sexe:'gender',langue:'preferredLang',taille:'heightCm',poids:'weightKg'});
export function sharedClientFieldsFromNutritionForm(form = {}) {
  const height=form.taille || {},weight=form.poids || {};
  const number=value=>value==null || value==='' ? null : Number(String(value).replace(',','.'));
  const h=number(height.value),w=number(weight.value);
  return canonicalSharedClientFields({firstName:form.prenom,lastName:form.nom,email:form.email,birthDate:form.dateNaissance,gender:form.sexe,preferredLang:form.langue,
    heightCm:h==null?null:h*({cm:1,m:100,ft:30.48,in:2.54}[height.unit||'cm'] ?? NaN),
    weightKg:w==null?null:w*({kg:1,lbs:0.45359237,lb:0.45359237}[weight.unit||'kg'] ?? NaN),
  });
}
export function overlaySharedClientForm(raw = {},profile = {},dirtyFields = []) {
  const values=canonicalSharedClientFields(profile),dirty=new Set(dirtyFields),next={...raw};
  for (const [path,field] of Object.entries(NUTRITION_SHARED_PATHS)) {
    if (dirty.has(field) || !sharedClientFieldPresent(profile,field)) continue;
    if (path==='taille' || path==='poids') {
      const unit=raw[path]?.unit || (path==='taille'?'cm':'kg');
      const divisor=(path==='taille'?{cm:1,m:100,ft:30.48,in:2.54}:{kg:1,lbs:0.45359237,lb:0.45359237})[unit];
      next[path]={unit,value:values[field]==null?'':values[field]/(divisor||1)};
    } else next[path]=values[field];
  }
  return next;
}
export function sharedClientPatchFromForm(form,baseline,dirtyFields=[]) {
  const values=sharedClientFieldsFromNutritionForm(form);
  return sharedClientFieldPatch(baseline,Object.fromEntries(dirtyFields.map(field=>[field,values[field]])));
}
