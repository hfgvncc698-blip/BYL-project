// Presentation helpers only: do not rewrite stored medical selections.
const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const none = new Set(['aucun','aucune','neant','none']);
const meaningful = value => Boolean(String(value ?? '').trim()) && !none.has(normalize(value));
export function nutritionVigilanceItems({pathologies=[],allergies='',foodExclusions=[]}={}) {
  const conditions = [...new Set(pathologies.filter(meaningful))];
  const exclusions = [...new Set(foodExclusions.filter(meaningful))];
  const allergy = meaningful(allergies) ? String(allergies).trim() : '';
  return {conditions,exclusions,allergy,count:conditions.length+exclusions.length+(allergy?1:0)};
}
export function nutritionDecimalDraft(raw) {
  if (!/^\d*(?:[.,]\d*)?$/.test(raw)) return {accepted:false};
  const value = raw === '' || raw === '.' || raw === ',' ? null : Number(raw.replace(',','.'));
  return value == null || Number.isFinite(value) ? {accepted:true,value} : {accepted:false};
}
