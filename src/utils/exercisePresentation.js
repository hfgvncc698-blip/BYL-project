import { usableCatalogMedia } from './catalogPresentation.js';

// Presentation enrichment never changes an assigned exercise's prescription or identity.
const DESCRIPTIVE_FIELDS = [
  'nom', 'name', 'title', 'groupe_musculaire', 'groupeMusculaire', 'muscle_group',
  'muscles_secondaires', 'musclesSecondaires', 'secondary_muscles',
  'articulations_sollicitees', 'articulations_solicitees', 'articulationsSolicitees', 'joints',
  'tendons_sollicites', 'tendons_solicites', 'tendons_sollicitees', 'tendons_solicitees',
  'ligaments_sollicites', 'ligaments_solicites', 'ligaments_sollicitees', 'ligaments_solicitees',
  'tendons', 'ligaments', 'consignes', 'contraintes', 'variantes',
  'image', 'image_homme', 'image_femme', 'video',
];
const hasContent = value => {
  if (typeof value === 'string') return Boolean(value.trim());
  if (Array.isArray(value)) return value.some(hasContent);
  if (value && typeof value === 'object') return Object.values(value).some(hasContent);
  return value !== undefined && value !== null;
};

export function exerciseTextItems(value) {
  if (typeof value === 'string') return value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) return value.flatMap(exerciseTextItems);
  if (value && typeof value === 'object') return Object.values(value).flatMap(exerciseTextItems);
  return typeof value === 'number' ? [String(value)] : [];
}

export function needsExerciseDetailsEnrichment(exercise = {}) {
  const ligaments = ['tendons_sollicites', 'tendons_solicites', 'tendons_sollicitees', 'tendons_solicitees',
    'ligaments_sollicites', 'ligaments_solicites', 'ligaments_sollicitees', 'ligaments_solicitees', 'tendons', 'ligaments'];
  return !ligaments.some(key => hasContent(exercise[key])) || !hasContent(exercise.consignes);
}

export function mergeExercisePresentation(assigned = {}, source = {}) {
  const result = { ...assigned };
  if (source.id === 'T384' && source.__collection === 'training' && source.__docId &&
      (!assigned.__docId || assigned.__docId === 'T384') &&
      (!assigned.nom || assigned.nom === source.nom)) {
    result.__docId = source.__docId;
  }
  for (const key of DESCRIPTIVE_FIELDS) {
    const present = ['image', 'image_homme', 'image_femme'].includes(key)
      ? hasUsableReference(assigned[key]) : hasContent(assigned[key]);
    if (!present && hasContent(source[key])) result[key] = source[key];
  }
  // Empty buckets (or old URL-less entries) must not hide a populated catalogue bucket.
  result.media = { ...(source.media || {}), ...(assigned.media || {}) };
  for (const sex of ['homme', 'femme']) {
    const old = assigned.media?.[sex] || {}, fresh = source.media?.[sex] || {};
    result.media[sex] = {
      ...fresh, ...old,
      images: Array.isArray(old.images) && old.images.some(isDisplayFrame) ? old.images : fresh.images || [],
      video: hasUsableReference(old.video) ? old.video : fresh.video || null,
    };
  }
  for (const container of ['translations', 'i18n', 'localized', 'locales']) {
    if (!source[container]) continue;
    result[container] = { ...(assigned[container] || {}) };
    for (const [lang, values] of Object.entries(source[container])) {
      const previous = assigned[container]?.[lang] || {};
      const translated = { ...previous };
      for (const key of DESCRIPTIVE_FIELDS) {
        if (!hasContent(previous[key]) && hasContent(values?.[key])) translated[key] = values[key];
      }
      result[container][lang] = translated;
    }
  }
  return result;
}

// Keep the viewer's lookup decision and both presentation merges in sync with
// the frames the panel can display. Old generated plans contain sample URLs.
function hasUsableReference(item) {
  const raw = mediaReference(usableCatalogMedia(item));
  return Boolean(raw) && !/^(?:javascript|data|blob):/i.test(raw);
}

function supportedPhase(item) {
  return !item?.key || /^(depart|arrivee|milieu(?:-\d+)?)$/i.test(item.key);
}

function isDisplayFrame(item) {
  return supportedPhase(item) && hasUsableReference(item);
}

export function hasExerciseMediaReferences(exercise = {}) {
  return ['homme', 'femme'].some(sex => {
    const bucket = exercise.media?.[sex];
    return (Array.isArray(bucket?.images) && bucket.images.some(isDisplayFrame)) ||
      hasUsableReference(bucket?.video) || hasUsableReference(exercise['image_' + sex]);
  }) || hasUsableReference(exercise.image);
}

function mediaReference(value) {
  const values = typeof value === 'string' ? [value] : [value?.url, value?.path, value?.src, value?.downloadURL];
  return values.find(item => typeof item === 'string' && item.trim())?.trim() || '';
}

// resolveUrl is the application's cached Storage resolver. No Firestore reads.
export async function resolveExerciseMediaReferences(exercise = {}, preferredSex = 'homme', resolveUrl) {
  const media = exercise.media || {};
  const preferred = preferredSex === 'femme' ? 'femme' : 'homme';
  const other = preferred === 'femme' ? 'homme' : 'femme';
  const resolveItem = async item => {
    if (!item) return null;
    const base = typeof item === 'string' ? { path: item } : item;
    const raw = mediaReference(item);
    if (!raw || /^(?:javascript|data|blob):/i.test(raw)) return { ...base, url: '' };
    try {
      const url = /^https?:\/\//i.test(raw) ? raw : await resolveUrl(raw);
      return { ...base, url: /^https?:\/\//i.test(url || '') ? url : '' };
    } catch { return { ...base, url: '' }; }
  };
  // The card extractors require a departure/arrival key, including for old
  // programmes that only stored image paths. Only fall back within this exercise.
  const resolved = { ...media };
  for (const sex of [preferred, other]) {
    const bucket = media[sex] || {};
    const entries = Array.isArray(bucket.images) ? bucket.images : [];
    const images = entries.filter(item => mediaReference(item) &&
      supportedPhase(item));
    const [photos, video] = await Promise.all([
      Promise.all(images.map(resolveItem)), resolveItem(bucket.video),
    ]);
    const frames = photos.map((photo, i) => ({
      ...photo, key: photo.key || (i === 0 ? 'depart' : 'arrivee'),
    }));
    if (!frames.some(photo => photo.url) && !video?.url) {
      const legacy = mediaReference(exercise[`image_${sex}`]) || (sex === preferred && mediaReference(exercise.image));
      if (legacy && !images.some(item => mediaReference(item) === legacy)) {
        frames.push(await resolveItem({ key: 'depart', path: legacy }));
      }
    }
    resolved[sex] = { ...bucket, images: frames, video };
    if (video?.url || frames.some(photo => photo.url)) {
      // A failed preferred bucket must not mask the alternate in getSexMediaBucket.
      if (sex !== preferred) resolved[preferred] = { images: [], video: null };
      break;
    }
  }
  return { ...exercise, media: resolved };
}
