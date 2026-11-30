import fr from "./locales/fr/recentUiTranslations.json" with { type: "json" };
import en from "./locales/en/recentUiTranslations.json" with { type: "json" };
import es from "./locales/es/recentUiTranslations.json" with { type: "json" };
import it from "./locales/it/recentUiTranslations.json" with { type: "json" };
import de from "./locales/de/recentUiTranslations.json" with { type: "json" };
import ru from "./locales/ru/recentUiTranslations.json" with { type: "json" };
import ar from "./locales/ar/recentUiTranslations.json" with { type: "json" };

// Aggregate for translation audits. The application imports only the active locale.
const recentUiTranslations = { fr, en, es, it, de, ru, ar };
export default recentUiTranslations;
