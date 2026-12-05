import { EXCEL_GROUPS } from './foodSurveyCatalog.js';
import { translateNutritionFoodName } from './nutritionFoodI18n.js';

export const NUTRITION_PDF_LANGUAGES = { fr: 'Français', en: 'English', de: 'Deutsch', es: 'Español', it: 'Italiano', ru: 'Русский', ar: 'العربية' };
const languageLabels = { fr: 'Langue du PDF', en: 'PDF language', de: 'PDF-Sprache', es: 'Idioma del PDF', it: 'Lingua del PDF', ru: 'Язык PDF', ar: 'لغة PDF' };
export const nutritionPdfLanguageLabel = language => languageLabels[String(language || 'fr').split('-')[0]] || languageLabels.fr;
export function nutritionPdfLanguage(...values) {
  return values.map(value => String(value || '').toLowerCase().split(/[-_]/)[0]).find(value => NUTRITION_PDF_LANGUAGES[value]) || 'fr';
}
export function nutritionPdfContext(i18n, language) {
  const lng = nutritionPdfLanguage(language);
  return { language: lng, resolvedLanguage: lng, t: i18n.getFixedT(lng, 'common'), exists: key => i18n.exists(key, { lng, ns: 'common' }) };
}
export const nutritionPdfPalette = { ink: '#171717', muted: '#525252', surface: '#F5F5F5', border: '#D4D4D4', paper: '#FFFFFF' };
const normalized = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function rationPdfGroup(item) {
  const explicit = item.group || item.category;
  if (explicit && normalized(explicit) !== 'ration') return explicit;
  const name = normalized(item.label);
  if (['volaille', 'viande', 'poisson', 'poissons', 'œufs', 'oeufs'].includes(name)) return 'VPO';
  return EXCEL_GROUPS.find(group => group.items.some(food => normalized(food.label) === name))?.group || item.label;
}
export function nutritionPdfFood(label, context) {
  const key = normalized(label).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return context.t(`auto.RationSpontaneeExcel.labels.${key}`, translateNutritionFoodName(label, context.language));
}
export function nutritionPdfAdvice(sheet, context) {
  if (!sheet?.id) return sheet;
  const result = { ...sheet };
  for (const field of ['title', 'summary', 'category', 'keyPoints', 'practicalTips', 'tags']) {
    if (sheet[field] == null) continue;
    const value = context.t(`auto.nutritionAdviceSheets.${sheet.id}.${field}`, { defaultValue: sheet[field], returnObjects: true });
    result[field] = Array.isArray(sheet[field]) && value && !Array.isArray(value) && typeof value === 'object' ? Object.values(value) : value;
  }
  return result;
}

// PDF text shaping may reorder the invisible RTL separators inserted by Intl.
// Keep the locale's date order but render the numeric date as a stable LTR run.
export function nutritionPdfDate(value, locale) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(nutritionPdfLanguage(locale), { year: 'numeric', month: '2-digit', day: '2-digit', numberingSystem: 'latn' })
    .format(date).replace(/[\u200e\u200f\u061c]/g, '');
}
