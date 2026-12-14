const metricKeys = {
  charge: "charge", series: "series", repetitions: "repetitions",
  duration: "temps", rest: "repos", distance: "distance",
};

const nameOf = (exercise) => exercise?.nom || exercise?.name || exercise?.title || exercise?.label;

// Choose the latest audit before looking at the exercise. An old change on
// another field must not reappear when a newer audit omits that exercise.
export function latestPlayerAdjustment(program, sessionIndex, flat, exerciseIndex) {
  const audits = [
    { source: "auto", record: program?.lastAutoProgression, date: program?.lastAutoProgression?.updatedAt },
    { source: "coach", record: program?.lastCopilotAdjustment, date: program?.lastCopilotAdjustment?.createdAt },
  ].filter(({ record }) => record?.sessionIndex === sessionIndex);
  if (!audits.length || audits.some(({ date }) => !Number.isFinite(Date.parse(date)))) return null;
  const [latest, other] = audits.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  if (other && Date.parse(latest.date) === Date.parse(other.date)) return null;

  const exercise = flat[exerciseIndex];
  const details = latest.record.changedDetails;
  if (!exercise || !Array.isArray(details)) return null;
  const matches = details.filter((item) => item?.exerciseIndex === exerciseIndex);
  if (matches.length !== 1) return null;
  const { exerciseName, exerciseId, field, before, after } = matches[0];
  if (!Object.hasOwn(metricKeys, field) || !Number.isFinite(before) || !Number.isFinite(after) ||
      before <= 0 || after <= 0 || before === after) return null;
  if (exerciseName !== (nameOf(exercise) || "Exercice")) return null;
  if (exerciseId != null) {
    if (exerciseId !== exercise.id) return null;
  } else if (!nameOf(exercise) || flat.filter((item) => nameOf(item) === exerciseName).length !== 1) {
    return null;
  }
  return { source: latest.source, key: metricKeys[field], before, after };
}

export function formatPlayerDelta(change, { prescribed, value, convert, unit, locale, time }) {
  if (!change || change.after !== prescribed || convert(change.after) !== value) return null;
  // Match the rounded endpoints visible in the editor, including lb and miles.
  const before = time ? Math.round(change.before) : convert(change.before);
  const after = time ? Math.round(change.after) : value;
  const difference = Number((after - before).toFixed(2));
  if (!difference) return null;
  const format = (n) => n.toLocaleString(locale, { maximumFractionDigits: 2 });
  const suffix = unit ? ` ${unit}` : "";
  return {
    text: `${difference > 0 ? "+" : "−"}${format(Math.abs(difference))}${suffix}`,
    range: `${format(before)} → ${format(after)}${suffix}`,
  };
}
