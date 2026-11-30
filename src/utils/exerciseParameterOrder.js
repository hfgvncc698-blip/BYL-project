// Stable technical keys: order never depends on language or stored custom order.
export const EXERCISE_PARAMETER_KEYS = Object.freeze([
  'series', 'repetitions', 'charge', 'temps', 'distance', 'vitesse',
  'allure', 'fc', 'rpm', 'inclinaison', 'resistance', 'watts', 'calories', 'tempo', 'intensite', 'repos',
]);
export const EXERCISE_PARAMETER_LABELS = Object.freeze([
  'Séries', 'Répétitions', 'Charge (kg)', 'Durée (min:sec)', 'Distance', 'Vitesse',
  'Allure', 'Fréquence cardiaque', 'Cadence (rpm)', 'Inclinaison (%)', 'Résistance', 'Watts', 'Objectif Calories', 'Tempo', 'Intensité', 'Repos (min:sec)',
]);
export function orderExerciseOptions(options = []) {
  const rank = label => { const i = EXERCISE_PARAMETER_LABELS.indexOf(label); return i < 0 ? Infinity : i; };
  return [...new Set(options.map(label => label === 'Résistance / Niveau' ? 'Résistance' : label))].sort((a, b) => rank(a) - rank(b));
}
export function orderExerciseMetrics(metrics = []) {
  const aliases = { set: 'series', reps: 'repetitions', load: 'charge', duration: 'temps', rest: 'repos', incline: 'inclinaison' };
  const rank = item => { const key = aliases[item.key] || item.key; const i = EXERCISE_PARAMETER_KEYS.indexOf(key); return i < 0 ? Infinity : i; };
  return [...metrics].sort((a, b) => rank(a) - rank(b));
}
