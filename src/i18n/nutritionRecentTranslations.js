import fr from "./locales/fr/nutritionRecentTranslations.json" with { type: "json" };
import en from "./locales/en/nutritionRecentTranslations.json" with { type: "json" };
import es from "./locales/es/nutritionRecentTranslations.json" with { type: "json" };
import de from "./locales/de/nutritionRecentTranslations.json" with { type: "json" };
import it from "./locales/it/nutritionRecentTranslations.json" with { type: "json" };
import ru from "./locales/ru/nutritionRecentTranslations.json" with { type: "json" };
import ar from "./locales/ar/nutritionRecentTranslations.json" with { type: "json" };

// Aggregate for translation audits. The application imports only the active locale.
const nutritionRecentTranslations = { fr, en, es, de, it, ru, ar };
export const NUTRITION_RECENT_TRANSLATION_LANGUAGES = Object.keys(nutritionRecentTranslations);
export default nutritionRecentTranslations;
