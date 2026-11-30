// Stored labels remain stable across languages and older automatic programmes.
export const CARDIO_OPTION_ALIASES = Object.freeze({
  Allure: ['allure', 'pace', 'min_km'],
  'Fréquence cardiaque': ['fc', 'frequence_cardiaque', 'fréquence_cardiaque', 'heartRate', 'hr', 'bpm'],
  'Cadence (rpm)': ['rpm', 'cadence_rpm'],
  Résistance: ['Résistance / Niveau', 'resistance', 'résistance'],
});
export const CARDIO_SET_FIELDS = Object.freeze({ Allure: 'allure', 'Fréquence cardiaque': 'fc', 'Cadence (rpm)': 'rpm' });
export function migrateCardioOptions(exercise) {
  const out = { ...exercise };
  for (const [label, aliases] of Object.entries(CARDIO_OPTION_ALIASES)) {
    if (out[label] == null) {
      const key = aliases.find(alias => out[alias] != null);
      if (key) out[label] = out[key]; // Preserve decimal and legacy text prescriptions.
    }
  }
  return out;
}
