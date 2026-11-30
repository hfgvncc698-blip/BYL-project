import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parse } from '@babel/parser';
import * as order from '../src/utils/exerciseParameterOrder.js';
import * as cardio from '../src/utils/builderCardioOptions.js';
import { isBuilderConfiguredDifferentSets } from '../src/utils/playerBuilderSync.js';
// Execute the actual builder functions, extracted by AST, without mounting React/Firebase.
const source = fs.readFileSync('src/components/ProgramBuilder.jsx', 'utf8');
const names = new Set(['allOptions','defaultOptions','optionAliasesForSave','advancedSetOptions','norm','uid','HISTORY_LOAD_META_KEY','parseNumberish','toSeconds','coerceDurationSeconds','migrateAliases','makeEmptySets','ensureSetsLengthPure','fillSetsFromGlobalsPure','getSeriesDiffFlag','getSeriesDetails','setsFromSeriesDetails','seriesDetailsFromSets','pruneUncheckedOptionsForSave','serializeExerciseForSave','isTimedLike','detectType','removeLegacyAutomaticHistoryLoads','normalizeExercise']);
const code = parse(source, {sourceType:'module', plugins:['jsx']}).program.body.filter(n => names.has(n.id?.name) || n.declarations?.some(d => names.has(d.id.name))).map(n => source.slice(n.start,n.end)).join('\n');
const context = vm.createContext({...order,...cardio,structuredClone,isBuilderConfiguredDifferentSets});
vm.runInContext(code,context);

for (const tempo of [0, 3, '3010', '3-0-1', '3-0-1-0', '3-1-X-0', '', 'lent']) {
 const normalized = context.normalizeExercise({id:'tempo', Tempo:tempo, 'Séries':2, optionsOrder:['Séries','Tempo']});
 assert.equal(normalized.Tempo,tempo);
 const saved = context.serializeExerciseForSave(normalized);
 assert.equal(saved.Tempo,tempo);
 const fromAlias=context.normalizeExercise({tempo_pattern:tempo,optionsOrder:['Tempo']});
 assert.equal(fromAlias.Tempo,tempo);
 const filled=context.fillSetsFromGlobalsPure(normalized);
 assert.equal(filled.sets[0].tempo,tempo);
 const advanced=context.serializeExerciseForSave({...filled,useAdvancedSets:true,seriesDiff:true,seriesDiffSource:'builder'});
 assert.equal(advanced.seriesDetails[0].Tempo,tempo);
 const reopened=context.normalizeExercise(advanced);
 assert.equal(reopened.sets[0].tempo,tempo);
 const disabled=context.serializeExerciseForSave({...reopened,optionsOrder:['Séries']});
 assert.equal(disabled.Tempo,undefined); assert.equal(disabled.sets[0].tempo,undefined);
 assert.equal(disabled.seriesDetails[0].Tempo,undefined);
}
const {tempoPhases,serializeTempoPhases,normalizeTempoPhase}=await import('../src/utils/builderTempo.js');
assert.deepEqual(tempoPhases('3010'),['3','0','1','0']);
assert.deepEqual(tempoPhases('3-1-X'),['3','1','X','0']);
assert.equal(tempoPhases('lent'),null);
for (const [input,expected] of [['.5','0.5'],[',5','0.5'],['3.','3'],['.','0'],['','0']]) assert.equal(normalizeTempoPhase(input),expected);
assert.equal(serializeTempoPhases(['3','1','X','0']),'3-1-X-0');
assert.equal(serializeTempoPhases(['0,5','1','2','0']),'0.5-1-2-0');
assert.equal(serializeTempoPhases(['','1','2','0']),null);
assert.equal(serializeTempoPhases(['-1','1','2','0']),null);
const {builderControlsCopy}=await import('../src/i18n/builderControlsCopy.js');
for(const lang of ['fr','en','es','it','de','ru','ar']) {
 const copy=builderControlsCopy(lang); assert.equal(copy.phases.length,4);
 for(const value of Object.values(copy)) assert.ok(value.length);
}
assert.ok(source.includes('isDisabled={!serverDraft.remote}'));
assert.ok(source.includes('serverDraft.restore(); draftDialog.onClose();'));
assert.ok(source.includes("serverDraft.status === 'Accès refusé' || serverDraft.remote"));
console.log('PASS tempo legacy/global/sets/serialize/restore/pruning, four-phase validation, seven-language copy and draft guards.');
