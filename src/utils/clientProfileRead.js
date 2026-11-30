// Read-only compatibility projection. Canonical fields win when legacy aliases
// disagree: without field timestamps, their relative freshness is unknowable.
const first = (...values) => values.find(value => value != null && value !== '');
export const profileText = value => Array.isArray(value) ? value.filter(v => v != null && v !== '').join(' · ') : String(value ?? '');
export function profileNumber(value) {
  if (value == null || String(value).trim() === '') return null;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}
export function profileLanguage(value) {
  const raw = String(value ?? '').trim().toLowerCase();
  const code = raw.split(/[-_]/)[0];
  if (['fr','en','de','it','es','ru','ar'].includes(code)) return code;
  for (const [language, names] of Object.entries({fr:['français','francais','french'],en:['english','anglais'],de:['deutsch','allemand'],it:['italiano','italien'],es:['español','espanol','espagnol'],ru:['русский','russe'],ar:['العربية','arabic','arabe']})) {
    if (names.includes(raw)) return language;
  }
  return raw || 'fr';
}
export function readClientProfile(profile = {}) {
  return {
    birthDate: first(profile.birthDate, profile.dateNaissance) ?? '',
    heightCm: profileNumber(first(profile.heightCm, profile.taille, profile.height)),
    weightKg: profileNumber(first(profile.weightKg, profile.poids, profile.weight)),
    goal: first(profile.goal, profile.objectif, profile.objectifs) ?? '',
    level: first(profile.level, profile.niveau, profile.niveauSportif, profile.sportLevel) ?? '',
    language: profileLanguage(first(profile.preferredLang, profile.settings?.langCode, profile.settings?.defaultLanguage, profile.langue, profile.language, profile.lang)),
  };
}
export function readBodyMeasurement(entry = {}) {
  const profile = readClientProfile(entry);
  return { ...entry, taille: profile.heightCm, poids: profile.weightKg,
    ...Object.fromEntries(['fatMass','muscleMass','waterMass','boneMass','metabolicAge','visceralFatScore','bmi'].map(field => [field, profileNumber(entry[field])])),
  };
}

export function profileDateInput(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const date = value?.toDate?.() ?? new Date(value?.seconds != null ? value.seconds * 1000 : value);
  if (!Number.isFinite(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

// Only fields actually edited are mirrored; never publish a read projection.
export function clientProfileEditAliases(edit = {}) {
  const result = {};
  const has = key => Object.prototype.hasOwnProperty.call(edit, key);
  if (has('taille')) Object.assign(result, { taille: profileNumber(edit.taille), heightCm: profileNumber(edit.taille) });
  if (has('poids')) Object.assign(result, { poids: profileNumber(edit.poids), weightKg: profileNumber(edit.poids) });
  if (has('dateNaissance')) Object.assign(result, { dateNaissance: edit.dateNaissance, birthDate: edit.dateNaissance });
  if (has('objectifs')) Object.assign(result, { objectifs: edit.objectifs, objectif: edit.objectifs, goal: edit.objectifs });
  if (has('niveauSportif')) Object.assign(result, { niveauSportif: edit.niveauSportif, niveau: edit.niveauSportif, level: edit.niveauSportif });
  return result;
}

export function nutritionBodyReadings(assessments = []) {
  return assessments.flatMap(assessment => {
    const timestamp = assessment.updatedAt ?? assessment.createdAt;
    const date = profileDateInput(timestamp);
    if (!date) return [];
    const input = assessment.inputs || {};
    const height = profileNumber(input.taille?.value);
    const weight = profileNumber(input.poids?.value);
    const heightFactor = { cm: 1, m: 100, in: 2.54, ft: 30.48 }[input.taille?.unit || 'cm'];
    const weightFactor = { kg: 1, lb: 1 / 2.20462262185, lbs: 1 / 2.20462262185 }[input.poids?.unit || 'kg'];
    return [{ id: assessment.id, date, timestamp,
      taille: height != null && heightFactor ? height * heightFactor : null,
      poids: weight != null && weightFactor ? weight * weightFactor : null,
      ...Object.fromEntries(Object.entries({fatMass:'fatMassPct',muscleMass:'muscleMassKg',waterMass:'waterMassPct',boneMass:'boneMassKg',metabolicAge:'metabolicAge',visceralFatScore:'visceralFatScore'}).map(([field, source]) => [field, profileNumber(input.body?.[source])])),
    }];
  });
}

export function scopedNutritionBodyReadings(summary, clientId, actorId, allowed) {
  return allowed && actorId && summary?.clientId === clientId && summary?.actorId === actorId
    ? summary.bodyReadings || [] : [];
}

// A birthday is a calendar date, not an instant in the viewer's time zone.
export function profileDateLabel(value, locale = 'fr') {
  const dateValue = value?.toDate?.() ?? (value?.seconds != null ? new Date(value.seconds * 1000) : value);
  const iso = dateValue instanceof Date ? (Number.isFinite(dateValue.getTime()) ? dateValue.toISOString().slice(0,10) : '') : profileDateInput(dateValue);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const date = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== iso) return '';
  try {
    return new Intl.DateTimeFormat(locale, {day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}).format(date);
  } catch {
    return new Intl.DateTimeFormat('fr', {day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}).format(date);
  }
}
