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
  for (const key of DESCRIPTIVE_FIELDS) {
    if (!hasContent(assigned[key]) && hasContent(source[key])) result[key] = source[key];
  }
  // Empty buckets (or old URL-less entries) must not hide a populated catalogue bucket.
  result.media = { ...(source.media || {}), ...(assigned.media || {}) };
  for (const sex of ['homme', 'femme']) {
    const old = assigned.media?.[sex] || {}, fresh = source.media?.[sex] || {};
    result.media[sex] = {
      ...fresh, ...old,
      images: Array.isArray(old.images) && old.images.some(item => Boolean(mediaReference(item))) ? old.images : fresh.images || [],
      video: mediaReference(old.video) ? old.video : fresh.video || null,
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

export function hasExerciseMediaReferences(exercise = {}) {
  return ['homme', 'femme'].some(sex => {
    const bucket = exercise.media?.[sex];
    return (bucket?.images || []).some(item => Boolean(mediaReference(item))) || Boolean(mediaReference(bucket?.video));
  }) || Boolean(exercise.image_homme || exercise.image_femme || exercise.image);
}

function mediaReference(value) {
  return typeof value === 'string' ? value.trim() : value?.url || value?.path || value?.src || '';
}

// resolveUrl is the application's cached Storage resolver. No Firestore reads.
export async function resolveExerciseMediaReferences(exercise = {}, preferredSex = 'homme', resolveUrl) {
  const media = exercise.media || {};
  const preferred = preferredSex === 'femme' ? 'femme' : 'homme';
  const other = preferred === 'femme' ? 'homme' : 'femme';
  const populated = sex => (media[sex]?.images || []).some(item => Boolean(mediaReference(item))) || Boolean(mediaReference(media[sex]?.video));
  const sex = populated(preferred) ? preferred : populated(other) ? other : preferred;
  const bucket = media[sex] || {};
  const legacyImage = exercise[`image_${sex}`] || exercise.image;
  const images = bucket.images?.length ? bucket.images : legacyImage ? [{ key: 'depart', path: legacyImage }] : [];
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
  const [resolvedImages, video] = await Promise.all([
    Promise.all(images.map(resolveItem)), resolveItem(bucket.video),
  ]);
  return { ...exercise, media: { ...media, [sex]: { ...bucket, images: resolvedImages.filter(Boolean), video } } };
}
