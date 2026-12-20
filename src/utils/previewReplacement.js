export function buildReplacementExercise(oldExercise, newExercise) {
  const keepKeys = [
    "series",
    "Séries",
    "séries",
    "repetitions",
    "Répétitions",
    "répétitions",
    "reps",
    "repos",
    "pause",
    "Repos (min:sec)",
    "Repos",
    "rest",
    "duree_repos",
    "temps",
    "temps_effort",
    "duree",
    "durée",
    "duree_effort",
    "Durée (min:sec)",
    "time",
    "charge",
    "poids",
    "weight",
    "Charge (kg)",
    "Charge (lbs)",
    "Intensité",
    "intensite",
    "Watts",
    "watts",
    "Inclinaison (%)",
    "inclinaison",
    "incline",
    "Objectif Calories",
    "calories",
    "Tempo",
    "tempo",
    "Vitesse",
    "vitesse",
    "speed",
    "Vitesse (km/h)",
    "Vitesse (mph)",
    "Distance",
    "distance",
    "Distance (m)",
    "Distance (miles)",
    "optionsOrder",
    "optionsEnabled",
    "options",
    "notes",
    "notesEnabled",
    "seriesDiff",
    "useAdvancedSets",
    "advancedSets",
    "seriesDetails",
    "sets",
    "series_sets",
    "series_differentes",
    "seriesDifferentes",
    "seriesDifferent",
    "perSet",
    "linkNext",
    "chainNext",
    "linkedNext",
    "linkWithNext",
    "link",
    "suivantLie",
    "chain",
    "chainRestMode",
  ];

  const preserved = {};
  keepKeys.forEach((key) => {
    if (oldExercise?.[key] !== undefined) preserved[key] = oldExercise[key];
  });

  const merged = {
    ...newExercise,
    ...preserved,
  };

  if (!merged.nom && merged.name) merged.nom = merged.name;
  if (!merged.name && merged.nom) merged.name = merged.nom;

  return merged;
}

export function replaceAt(sessions, target, source) {
  const { sessionIndex, sectionKey, exerciseIndex } = target;
  const session = sessions[sessionIndex];
  const legacy = sectionKey === "corps" && !(
    session?.echauffement || session?.corps || session?.bonus || session?.retourCalme
  );
  const key = legacy ? "exercises" : sectionKey;
  const list = session?.[key];
  if (!Array.isArray(list) || !list[exerciseIndex]) throw new Error("Missing replacement target");
  const next = sessions.slice();
  const exercises = list.slice();
  exercises[exerciseIndex] = buildReplacementExercise(list[exerciseIndex], source);
  next[sessionIndex] = { ...session, [key]: exercises };
  return next;
}

function hasText(value) {
  if (typeof value === "string") return Boolean(value.trim());
  return value && typeof value === "object" && Object.values(value).some(hasText);
}

export function usableVariant(source, displayMedia = []) {
  return Boolean(source?.__docId && hasText(source.nom || source.name) &&
    (displayMedia.length || hasText(source.consignes)));
}
