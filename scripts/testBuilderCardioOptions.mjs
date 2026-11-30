import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parse } from '@babel/parser';
import * as order from '../src/utils/exerciseParameterOrder.js';
import * as cardio from '../src/utils/builderCardioOptions.js';
import { exerciseParameterLabel } from '../src/i18n/exerciseParameterCopy.js';
import { isBuilderConfiguredDifferentSets } from '../src/utils/playerBuilderSync.js';
// Execute the actual builder functions, extracted by AST, without mounting React/Firebase.
const source = fs.readFileSync('src/components/ProgramBuilder.jsx', 'utf8');
const names = new Set(['allOptions','defaultOptions','optionAliasesForSave','advancedSetOptions','norm','uid','HISTORY_LOAD_META_KEY','parseNumberish','toSeconds','coerceDurationSeconds','migrateAliases','makeEmptySets','ensureSetsLengthPure','fillSetsFromGlobalsPure','getSeriesDiffFlag','getSeriesDetails','setsFromSeriesDetails','seriesDetailsFromSets','pruneUncheckedOptionsForSave','serializeExerciseForSave','isTimedLike','detectType','removeLegacyAutomaticHistoryLoads','normalizeExercise']);
const code = parse(source, {sourceType:'module', plugins:['jsx']}).program.body.filter(n => names.has(n.id?.name) || n.declarations?.some(d => names.has(d.id.name))).map(n => source.slice(n.start,n.end)).join('\n');
const context = vm.createContext({...order,...cardio,structuredClone,isBuilderConfiguredDifferentSets});
vm.runInContext(code,context);
const input = {id:'synthetic',type_exercice:'cardio',series:1,allure:'5:30',fc:145,rpm:72,resistance:4,niveau:'débutant',cadence:'3010',custom:99,optionsOrder:['Séries','Allure','Fréquence cardiaque','Cadence (rpm)','Résistance / Niveau','Résistance','custom'],optionsEnabled:{allure:true,fc:true,rpm:true,resistance:true}};
const normalized = context.normalizeExercise(input);
assert.equal(normalized.Allure,'5:30');assert.equal(normalized['Fréquence cardiaque'],145);assert.equal(normalized['Cadence (rpm)'],72);assert.equal(normalized.Résistance,4);
assert.equal(normalized.optionsOrder.filter(x=>x==='Résistance').length,1);
const saved = context.serializeExerciseForSave(normalized);
assert.equal(saved.Allure,'5:30');assert.equal(saved.custom,99);assert.equal(saved.cadence,'3010');
for(const [label,field] of Object.entries(cardio.CARDIO_SET_FIELDS)) {
 const toggled = structuredClone(normalized); toggled.optionsOrder=toggled.optionsOrder.filter(x=>x!==label);
 assert.equal(toggled[label],normalized[label],'toggle keeps value until save');
 const off=context.serializeExerciseForSave(toggled);assert.equal(off[label],undefined);assert.equal(off[field],undefined);assert.equal(off.optionsEnabled[field],false);
 const reloaded=context.normalizeExercise(off);assert.equal(reloaded.optionsOrder.includes(label),false);assert.equal(reloaded[label],undefined);
}
const advanced={...normalized,useAdvancedSets:true,seriesDiff:true,seriesDiffSource:'builder',sets:[{_id:'s1',allure:'5:30',fc:145,rpm:72}]};
const savedAdvanced=context.serializeExerciseForSave(advanced);assert.equal(savedAdvanced.seriesDetails[0].Allure,'5:30');
const reopened=context.normalizeExercise(savedAdvanced);assert.equal(reopened.sets[0].allure,'5:30');assert.equal(reopened.sets[0].fc,145);assert.equal(reopened.sets[0].rpm,72);
const flagsOnly=context.normalizeExercise({type_exercice:'cardio',optionsEnabled:{allure:true,fc:true,rpm:true},allure:5.5,fc:140,rpm:80});assert.equal(flagsOnly.optionsOrder.length,3);assert.equal(flagsOnly.Allure,5.5);
assert.equal(context.normalizeExercise({niveau:'débutant',optionsOrder:['Résistance / Niveau']}).Résistance,undefined);
assert.equal(order.EXERCISE_PARAMETER_LABELS.length,16);
for(const lang of ['fr','en','es','it','de','ru','ar']) for(const label of order.EXERCISE_PARAMETER_LABELS) assert.ok(exerciseParameterLabel(label,lang));
console.log('PASS actual builder normalization/serialization: all cardio metrics, legacy aliases, text pace, advanced sets, toggles/reload, flags-only and seven languages.');
