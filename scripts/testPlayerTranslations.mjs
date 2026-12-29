import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import i18next from "i18next";

const read = file => readFileSync(new URL("../src/" + file, import.meta.url), "utf8");
const keys = new Set(["mode", "manual", "manualHint", "assisted", "assistedHint", "auto", "autoHint", "applied", "declined"]
  .map(key => "progression." + key));
for (const file of [
  "components/SessionPlayer.jsx",
  "components/session/UpcomingExercises.jsx",
  "components/session/ExerciseHistoryPanel.jsx",
  "components/session/ExerciseHistoryDetails.jsx",
  "components/session/SessionScheduleSuggestionModal.jsx",
  "components/ProgressionModeSelect.jsx",
  "hooks/useProgramProgression.js",
  "utils/playerHistoryFormat.js",
]) {
  for (const [, key] of read(file).matchAll(/\btr?\(\s*["']([^"']+)["']/g)) keys.add(key);
}

// Merge in the same order as src/i18n/index.js. Never borrow another language.
const i18n = i18next.createInstance();
await i18n.init({ lng: "fr", fallbackLng: false, resources: {}, defaultNS: "common" });
const placeholders = text => (text.match(/{{[^}]+}}/g) || []).sort();
const errors = [];
for (const locale of ["fr", "en", "es", "de", "it", "ru", "ar"]) {
  for (const bundle of ["common", "nutritionRecentTranslations", "recentUiTranslations"]) {
    const data = JSON.parse(read(`i18n/locales/${locale}/${bundle}.json`));
    i18n.addResourceBundle(locale, "common", data, true, true);
  }
  for (const key of keys) {
    const value = i18n.getResource(locale, "common", key);
    if (typeof value !== "string" || !value.trim() || value === key) {
      errors.push(`${locale} missing ${key}`);
      continue;
    }
    const reference = i18n.getResource("fr", "common", key);
    if (reference) assert.deepEqual(placeholders(value), placeholders(reference), `${locale} ${key}`);
  }
}
assert.deepEqual(errors, []);
console.log(`Player translations OK, ${keys.size} keys in 7 languages without fallback`);
