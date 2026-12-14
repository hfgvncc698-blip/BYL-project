export const toClockMMSS = (s) => {
  const n = Math.max(0, Math.round(Number(s) || 0));
  const m = Math.floor(n / 60);
  const sec = n % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

function cleanHistoryFieldLabel(field = "") {
  return String(field || "").replace(/\s*\(set\s*\d+\)\s*$/i, "").trim();
}

const HISTORY_FIELD_LABEL_KEYS = {
  "Répétitions": "repetitions",
  "Charge (kg)": "loadKg",
  "Durée (min:sec)": "duration",
  "Repos (min:sec)": "rest",
  Distance: "distance",
  Vitesse: "speed",
  "Inclinaison (%)": "incline",
  "Objectif Calories": "calories",
  Intensité: "intensity",
  Tempo: "tempo",
  Séries: "sets",
  "Séries différentes": "differentSets",
  notes: "notes",
};

export function getHistoryFieldLabel(label = "", t) {
  const clean = cleanHistoryFieldLabel(label);
  const translate = typeof t === "function" ? t : (_key, fallback) => fallback;
  if (clean.startsWith("Paramètre ")) {
    const field = clean.replace(/^Paramètre\s+/i, "").trim();
    return translate("sessionPlayer.historyFields.parameter", "Paramètre {{field}}", {
      field: getHistoryFieldLabel(field, t),
    });
  }
  const key = HISTORY_FIELD_LABEL_KEYS[clean];
  return key ? translate(`sessionPlayer.historyFields.${key}`, clean) : clean || label;
}

export function formatHistoryNumber(value, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(digits)));
}

const RM_PERCENT_TABLE = [
  { reps: 1, percent: 100 },
  { reps: 2, percent: 96.9 },
  { reps: 3, percent: 93.1 },
  { reps: 4, percent: 89.8 },
  { reps: 5, percent: 87.4 },
  { reps: 6, percent: 85.8 },
  { reps: 7, percent: 82.9 },
  { reps: 8, percent: 80.4 },
  { reps: 9, percent: 78.6 },
  { reps: 10, percent: 76.2 },
  { reps: 15, percent: 70 },
  { reps: 20, percent: 65 },
  { reps: 25, percent: 60 },
];

export function getOneRmPercentForReps(repsValue) {
  const reps = Number(repsValue);
  if (!Number.isFinite(reps) || reps <= 0) return null;
  const exact = RM_PERCENT_TABLE.find((entry) => entry.reps === reps);
  if (exact) return exact.percent;
  const lower = [...RM_PERCENT_TABLE].reverse().find((entry) => entry.reps < reps);
  const upper = RM_PERCENT_TABLE.find((entry) => entry.reps > reps);
  if (lower && upper) {
    const ratio = (reps - lower.reps) / (upper.reps - lower.reps);
    return lower.percent + (upper.percent - lower.percent) * ratio;
  }
  return 100 / (1 + reps / 30);
}

function estimateOneRepMaxFromSet(set = {}) {
  const charge = Number(set?.chargeKg);
  const reps = Number(set?.reps);
  const percent = getOneRmPercentForReps(reps);
  if (!Number.isFinite(charge) || charge <= 0 || !percent) return 0;
  return charge / (percent / 100);
}

export function getBestStrengthSet(snapshot = {}) {
  const sets = Array.isArray(snapshot?.sets) ? snapshot.sets : [];
  return sets.reduce((best, set) => {
    const estimate = estimateOneRepMaxFromSet(set);
    if (estimate <= 0) return best;
    if (!best || estimate > best.estimatedOneRepMax) {
      return { set, estimatedOneRepMax: estimate };
    }
    return best;
  }, null);
}

function formatWeightRepsLine(charge, reps, t) {
  const translate = typeof t === "function" ? t : (_key, fallback) => fallback;
  return translate("sessionPlayer.weightXRepsLabel", "{{weight}} kg x {{reps}} reps", {
    weight: formatHistoryNumber(charge),
    reps: formatHistoryNumber(reps, 0),
  });
}

function formatRepsLine(reps, t) {
  const translate = typeof t === "function" ? t : (_key, fallback) => fallback;
  return translate("sessionPlayer.repsValue", "{{reps}} reps", {
    reps: formatHistoryNumber(reps, 0),
  });
}

export function localizeHistorySessionTitle(title = "", t) {
  const translate = typeof t === "function" ? t : (_key, fallback) => fallback;
  const raw = String(title || "").trim();
  const match = raw.match(/^(?:séance|seance|session|sessione)\s*(\d+)$/i);
  if (match) {
    return translate("sessionPlayer.sessionN", "Séance {{n}}", { n: Number(match[1]) });
  }
  return raw;
}

export function getHistoryMainLine(snapshot = {}, t) {
  const top = snapshot?.summary?.topSet || {};
  const charge = Number(top.chargeKg);
  const reps = Number(top.reps);
  if (Number.isFinite(charge) && charge > 0 && Number.isFinite(reps) && reps > 0) {
    return formatWeightRepsLine(charge, reps, t);
  }
  if (Number.isFinite(charge) && charge > 0) return `${formatHistoryNumber(charge)} kg`;
  if (Number.isFinite(reps) && reps > 0) return formatRepsLine(reps, t);
  const duration = Number(top.durationSec || snapshot?.sets?.[0]?.durationSec);
  if (Number.isFinite(duration) && duration > 0) return toClockMMSS(duration);
  const distance = Number(top.distance || snapshot?.sets?.[0]?.distance);
  if (Number.isFinite(distance) && distance > 0) return `${formatHistoryNumber(distance)} m`;
  const firstValue = (snapshot?.sets || [])
    .flatMap((set) => Object.values(set?.values || {}))
    .find((entry) => entry?.display);
  if (firstValue) return `${getHistoryFieldLabel(firstValue.label, t)} : ${firstValue.display}`;
  const firstChange = Array.isArray(snapshot?.changes) ? snapshot.changes.find((entry) => entry?.display) : null;
  if (firstChange) return `${getHistoryFieldLabel(firstChange.label, t)} : ${firstChange.display}`;
  return "";
}
