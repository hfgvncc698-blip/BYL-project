import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import i18next from 'i18next';
import { nutritionPdfContext, nutritionPdfLanguage, nutritionPdfFood, nutritionPdfAdvice, nutritionPdfDate, rationPdfGroup } from '../src/utils/nutritionPdfPresentation.js';
import { buildRationMeals } from '../src/utils/rationMenu.js';
import RationMealsPdf from '../src/components/nutrition/RationMealsPdf.js';
const resources = Object.fromEntries(['fr','en','de','es','it','ru','ar'].map(lang => [lang, { common: JSON.parse(readFileSync(`src/i18n/locales/${lang}/common.json`)) }]));
const ui = i18next.createInstance();
await ui.init({ lng: 'fr', fallbackLng: 'fr', defaultNS: 'common', resources });
const text = node => typeof node === 'string' ? node : typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(text).join(' ') : text(node?.props?.children || []);
assert.equal(nutritionPdfLanguage('it-IT', 'fr'), 'it');
assert.equal(nutritionPdfLanguage('invalid', 'de-DE'), 'de');
assert.equal(nutritionPdfLanguage(), 'fr');
assert.equal(nutritionPdfDate(new Date(2026, 11, 2), 'ar'), '02/12/2026');
assert.equal(nutritionPdfDate(new Date(2026, 11, 2), 'fr'), '02/12/2026');
assert.equal(nutritionPdfDate(new Date(2026, 11, 2), 'en'), '12/02/2026');
assert.equal(rationPdfGroup({ label: 'Volaille' }), 'VPO');
assert.equal(rationPdfGroup({ label: 'Fromage' }), 'Produits laitiers');
const meals = [{ key: 'dejeuner', kcal: 400, macros: { prot: 20, lip: 16, glu: 44 }, items: [{ label: 'Volaille', group: 'VPO', qty: 123.5, unit: 'g' }] }];
for (const language of Object.keys(resources)) {
  const context = nutritionPdfContext(ui, language);
  const common = { meals, locale: language, foodLabel: value => nutritionPdfFood(value, context) };
  const ration = text(RationMealsPdf({ ...common, categoriesOnly: true }));
  const survey = text(RationMealsPdf(common));
  assert.ok(ration.includes(nutritionPdfFood('VPO', context)), language);
  assert.ok(!ration.includes(nutritionPdfFood('Volaille', context)), language);
  assert.ok(survey.includes(nutritionPdfFood('Volaille', context)), language);
  assert.ok(ration.includes(new Intl.NumberFormat(language).format(123.5)));
  assert.equal(ui.language, 'fr', 'PDF locale must not mutate interface');
  const advice = nutritionPdfAdvice({ id:'base-alimentation', title:'Bases', keyPoints:['Fallback'] }, context);
  assert.ok(Array.isArray(advice.keyPoints));
  assert.deepEqual(nutritionPdfAdvice({ id:'custom-sheet', title:'Texte personnalisé' }, context), { id:'custom-sheet', title:'Texte personnalisé' });
}
const assessment = { ration: { selected: { items: [{ group:'VPO', label:'Volaille', meal:'dejeuner', qty:123.5, unit:'g' }] } } };
const built = buildRationMeals(assessment);
assert.ok(built[0]?.items[0]);
assert.equal(built[0].items[0].label,'Volaille');
assert.equal(built[0].items[0].group,'VPO');
assert.equal(built[0].items[0].qty,123.5);
assert.deepEqual(meals[0].items[0],{label:'Volaille',group:'VPO',qty:123.5,unit:'g'});
console.log('Nutrition PDF: 7 isolated locales, category vs consumed food, quantities, groups and custom fallback preserved.');

// Exercise the actual JSX document, not a reconstruction of its food renderer.
// This catches accidental use of the UI locale by nested PDF components.
const React = (await import('react')).default;
const renderer = await import('@react-pdf/renderer');
const { transformWithOxc } = await import('vite');
const { MENU_MEAL_LABEL, MENU_MEALS_ORDER, rationMenuNum } = await import('../src/utils/rationMenu.js');
const { translateNutritionFoodName, translateNutritionObjective } = await import('../src/utils/nutritionFoodI18n.js');
const source = readFileSync('src/components/ClientNutritionSharedSection.jsx', 'utf8');
const templateSource = source.slice(source.indexOf('const clientPdfStyles ='), source.indexOf('const extractFoodSurveyRows =')).replace('export function ClientNutritionPdfDoc', 'function ClientNutritionPdfDoc');
const transformed = await transformWithOxc(templateSource, 'nutrition-template-test.jsx', { jsx: { runtime: 'classic' } });
const dependencyValues = { React, ...Object.fromEntries(['Document', 'Page', 'View', 'StyleSheet'].map(key => [key, renderer[key]])), PdfText: renderer.Text, PdfImage: renderer.Image, i18n: ui, MENU_MEAL_LABEL, MENU_MEALS_ORDER, rationMenuNum, translateNutritionFoodName, translateNutritionObjective, nutritionPdfDate, r0: value => Math.round(rationMenuNum(value)) };
const ClientNutritionPdfDoc = new Function(...Object.keys(dependencyValues), `${transformed.code}\nreturn ClientNutritionPdfDoc;`)(...Object.values(dependencyValues));
const context = nutritionPdfContext(ui, 'it');
const doc = ClientNutritionPdfDoc({ pdfI18n: context, RationMealsPdf, sections: { ration: true }, rationMeals: meals, rationTotals: { kcal: 400, p: 30, f: 12, c: 48 }, sharedDate: '02/12/2026' });
const descendants = node => Array.isArray(node) ? node.flatMap(descendants) : node && typeof node === 'object' ? [node, ...descendants(node.props?.children)] : [];
const rationNode = descendants(doc).find(node => node.type === RationMealsPdf);
assert.equal(rationNode.props.locale, 'it', 'Nested ration PDF must use selected PDF locale, not French UI');
const nestedText = text(RationMealsPdf(rationNode.props));
assert.ok(nestedText.includes('Totale giornaliero'));
assert.ok(nestedText.includes('Proteine'));
assert.ok(nestedText.includes('Grassi'));
assert.ok(!nestedText.includes('Protéines'));
assert.ok(text(doc).includes('Proteine 30 g'));
assert.equal(ui.language, 'fr');
console.log('Complete client PDF JSX: French UI / Italian export keeps Italian macro labels and spaced quantities.');

const menuSource = readFileSync('src/components/MenuJournalierFromRation.jsx', 'utf8');
const menuTemplate = menuSource.slice(menuSource.indexOf('const menuPdfStyles ='), menuSource.indexOf('const calcAgeFromDate =')).replace('export function MenuPdfDoc', 'function MenuPdfDoc');
const menuTransformed = await transformWithOxc(menuTemplate, 'nutrition-menu-template-test.jsx', { jsx: { runtime: 'classic' } });
const menuDependencies = { ...dependencyValues, nutritionPdfAdvice };
const MenuPdfDoc = new Function(...Object.keys(menuDependencies), `${menuTransformed.code}\nreturn MenuPdfDoc;`)(...Object.values(menuDependencies));
for (const language of Object.keys(resources)) {
  const pdfI18n = nutritionPdfContext(ui, language);
  const internalSource = pdfI18n.t('auto.MenuJournalierFromRation.ration_auto', 'Ration auto');
  const ration = { sourceLabel: internalSource, kcal: 400, coveredMeals: 1, macroLine: 'P 30 g • L 12 g • G 48 g', meals };
  const exported = MenuPdfDoc({ pdfI18n, RationMealsPdf, sections: { ration: true }, ration, date: new Date(2026, 11, 2) });
  const cards = descendants(exported).filter(node => node.props?.label != null && node.props?.value != null);
  assert.equal(cards.length, 3, 'Only energy, reference meals and macros belong in the client PDF summary');
  assert.ok(!cards.some(card => card.props.value === internalSource || card.props.label === pdfI18n.t('auto.MenuJournalierFromRation.source', 'Source')));
  assert.deepEqual(cards.map(card => card.props.value), ['400 kcal', '1', ration.macroLine]);
  assert.equal(descendants(exported).find(node => node.type === RationMealsPdf).props.meals, meals);
  assert.equal(ration.sourceLabel, internalSource, 'Source metadata remains intact internally');
}
console.log('Complete menu PDF JSX: internal ration source hidden in all 7 locales; energy, meals, macros and metadata preserved.');
