// Display only. The assigned exercise keeps its own identity and prescription.
export const standingCalfDoc = "Extension_Mollets_Debout";

function matchesTraining(exercise, id, slug) {
  if (!exercise || (exercise.__collection && exercise.__collection !== "training")) return false;
  const keys = [exercise.id, exercise.exerciseId, exercise.exercise_id, exercise.docId, exercise.__docId];
  const code = keys.find(key => /^T\d+$/i.test(key));
  if (code) return code.toUpperCase() === id;
  return [...keys, exercise.nom, exercise.name, exercise.title].some(key =>
    typeof key === "string" && key.trim().toLowerCase().replace(/[\s-]+/g, "_") === slug.toLowerCase()
  );
}

export const needsStandingCalfMedia = exercise => matchesTraining(exercise, "T379", "Mollets_debout_machine");
export const isStandingCalfSource = exercise => matchesTraining(exercise, "T031", standingCalfDoc);

// Share a single catalog read across preview cards and the details dialog.
export function createStandingMediaLoader(readDocument) {
  let request;
  return () => {
    request ??= readDocument(standingCalfDoc)
      .then(exercise => exercise?.media)
      .catch(() => null)
      .then(media => {
        if (!media) request = undefined;
        return media;
      });
    return request;
  };
}
