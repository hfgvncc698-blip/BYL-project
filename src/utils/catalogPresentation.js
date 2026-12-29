import { needsStandingCalfMedia } from './standingCalfMedia.js';

const plank = 'Gainage_abdominal_lesté';
const crunch = 'Crunch_machine_unilatéral';
const ids = exercise => [exercise.__docId, exercise.docId, exercise.sourceExerciseId,
  exercise.exerciseId, exercise.exercise_id, exercise.id].filter(Boolean);

// null = ordinary lookup, empty string = ambiguous legacy code, never query by T384.
export function splitCatalogId(exercise = {}) {
  if (exercise.__collection && exercise.__collection !== 'training') return null;
  const keys = ids(exercise);
  const documents = [plank, crunch].filter(key => keys.includes(key));
  if (documents.length) return documents.length === 1 ? documents[0] : '';
  if (!keys.includes('T384')) return null;
  const name = String(exercise.nom || exercise.name || exercise.title || '').trim();
  return [plank, crunch].find(key => key.replaceAll('_', ' ') === name) || '';
}

function verifiedMedia(id, clip = false) {
  return Object.fromEntries(['homme', 'femme'].map(sex => {
    const prefix = 'Exercices/' + id + '/' + sex;
    return [sex, {
      images: (clip ? ['depart', 'arrivee'] : ['depart']).map(key => ({ key, path: prefix + '-' + key + '.png' })),
      video: clip ? { path: prefix + '.mp4' } : null,
    }];
  }));
}

const reviewed = {
  T020: verifiedMedia('T020', true),
  T379: verifiedMedia('T031', true),
  ER010: verifiedMedia('ER011'),
  [plank]: verifiedMedia('T384'),
};

function replaceMedia(exercise, media = {}) {
  return { ...exercise, media, image: '', image_homme: '', image_femme: '' };
}

export function usableCatalogMedia(item) {
  const raw = typeof item === 'string' ? item : item?.url || item?.path || item?.src || item?.downloadURL;
  if (!raw) return item;
  const path = String(raw).replace(/%2f/ig, '/');
  return /\/mon-projet\.appspot\.com\/|\/\.\.\.\/|(?:^|\/)Exercices\/T378\/(homme|femme)-depart\.png(?:\?|$)/i.test(path) ? null : item;
}

function phase(item) {
  if (item?.path === 'Exercices/T353/homme-arivee.png' || item?.path === 'Exercices/C163/femme-arivee.png') {
    return { ...item, key: 'arrivee' };
  }
  if (item?.path === 'Exercices/T334/homme-millieu-1.png') return { ...item, key: 'milieu-1' };
  return item;
}

// Presentation only. Never pass the result to programme persistence.
export function catalogPresentation(exercise) {
  if (!exercise) return exercise;
  const keys = ids(exercise);
  const name = String(exercise.nom || exercise.name || exercise.title || '').trim();
  const split = splitCatalogId(exercise);
  if (split !== null) {
    return replaceMedia(exercise, split === plank && keys.includes(plank) ? reviewed[plank] : {});
  }
  if (!exercise.__collection || exercise.__collection === 'training') {
    if (keys.includes('T020') || keys.includes('Leg_Curl_Debout') || name === 'Leg Curl Debout') {
      return replaceMedia(exercise, reviewed.T020);
    }
    if (needsStandingCalfMedia(exercise)) return replaceMedia(exercise, reviewed.T379);
    if (/^crunch machine unilat[eé]ral$/i.test(name)) return replaceMedia(exercise);
  }
  if ((!exercise.__collection || exercise.__collection === 'ergometre') &&
      (keys.includes('ER010') || keys.includes('Vélo_stationnaire_-_Pédalage_continu'))) {
    return replaceMedia(exercise, reviewed.ER010);
  }
  const media = { ...exercise.media };
  for (const sex of ['homme', 'femme']) {
    const bucket = media[sex];
    if (!bucket) continue;
    const images = Array.isArray(bucket.images) ? bucket.images.filter(usableCatalogMedia).map(phase) : [];
    media[sex] = { ...bucket, images, video: usableCatalogMedia(bucket.video) };
  }
  return { ...exercise, media, image: usableCatalogMedia(exercise.image),
    image_homme: usableCatalogMedia(exercise.image_homme), image_femme: usableCatalogMedia(exercise.image_femme) };
}
