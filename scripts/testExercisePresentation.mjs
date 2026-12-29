import assert from 'node:assert/strict';
import {exerciseTextItems, mergeExercisePresentation, needsExerciseDetailsEnrichment, hasExerciseMediaReferences, resolveExerciseMediaReferences} from '../src/utils/exercisePresentation.js';
import {applyPlayerExerciseEdit, getPlayerExerciseSourceId} from '../src/utils/playerExerciseEditing.js';
import {localizeExercise} from '../src/utils/exerciseI18n.js';
const source = {id:'catalogue',nom:'Catalogue name',series:1,charge:0,notes:'source note',tendons_sollicites:['Ligament A'],consignes:{posture:'Stable'},media:{homme:{images:[{key:'depart',path:'exercises/step/homme.png',url:''}],video:null}},translations:{en:{tendons_sollicites:['Ligament A EN'],consignes:{posture:'Stable EN'}}}};
const assigned = {id:'instance',sourceExerciseId:'catalogue',nom:'Custom name',series:4,charge:12.5,notes:'Coach note',tendons_sollicites:[],consignes:'',media:{homme:{images:[],video:null}},translations:{en:{tendons_sollicites:[]}}};
const before = JSON.stringify({source,assigned});
const merged=mergeExercisePresentation(assigned,source);
assert.equal(getPlayerExerciseSourceId(assigned),'catalogue');
for(const key of ['id','sourceExerciseId','nom','series','charge','notes'])assert.deepEqual(merged[key],assigned[key]);
assert.deepEqual(merged.tendons_sollicites,['Ligament A']);
assert.deepEqual(localizeExercise(merged,'en').tendons_sollicites,['Ligament A EN']);
assert.equal(JSON.stringify({source,assigned}),before);
assert.equal(needsExerciseDetailsEnrichment(assigned),true);
assert.equal(needsExerciseDetailsEnrichment(merged),false);
assert.deepEqual(exerciseTextItems('Commencer léger.'),['Commencer léger.']);
assert.deepEqual(exerciseTextItems(['Un', 'Deux']),['Un','Deux']);
assert.deepEqual(exerciseTextItems({posture:'Stable',retour:'Lent'}),['Stable','Lent']);
assert.deepEqual(exerciseTextItems(null),[]);
assert.deepEqual(exerciseTextItems('  '),[]);
assert.equal(hasExerciseMediaReferences(merged),true);
let calls=[];
const resolved=await resolveExerciseMediaReferences(merged,'homme',async p=>{calls.push(p);return 'https://example.test/step.png';});
assert.deepEqual(calls,['exercises/step/homme.png']);
assert.equal(resolved.media.homme.images[0].url,'https://example.test/step.png');
assert.equal(merged.media.homme.images[0].url,'');
const failed=await resolveExerciseMediaReferences(merged,'homme',async()=>{throw new Error('denied');});
assert.equal(failed.media.homme.images[0].url,'');
let httpCalls=0;
await resolveExerciseMediaReferences(resolved,'homme',async()=>{httpCalls++;});
assert.equal(httpCalls,0);
const unsafe=await resolveExerciseMediaReferences({media:{homme:{images:[{key:'depart',url:'javascript:alert(1)'}]}}},'homme',async()=>{throw new Error('must not resolve');});
assert.equal(unsafe.media.homme.images[0].url,'');
const legacy=await resolveExerciseMediaReferences({image_homme:'exercises/old.png'},'homme',async()=> 'https://example.test/old.png');
assert.equal(legacy.media.homme.images[0].url,'https://example.test/old.png');

const placeholderMedia=mergeExercisePresentation({media:{homme:{images:[{key:'depart',url:''}],video:{url:''}}}},source);
assert.equal(placeholderMedia.media.homme.images[0].path,'exercises/step/homme.png');

const secondInstance = {...assigned, id:'instance-2',series:2,charge:30,notes:'Second prescription'};
const redisplayed = mergeExercisePresentation(secondInstance, merged);
assert.equal(redisplayed.id,'instance-2');
assert.equal(redisplayed.series,2);
assert.equal(redisplayed.charge,30);
assert.equal(redisplayed.notes,'Second prescription');
// A catalogue replacement may contain Storage paths only, including a failed
// video and the same photo repeated in the legacy field.
const edit = applyPlayerExerciseEdit({
  programData: {sessions: [{corps: [{id:'old', 'Séries':4, image:'old.png'}]}]},
  sessionIndex: 0, mapping: {sectionKey:'corps', index:0}, mode:'replace', instanceId:'new',
  selectedExercise: {
    id:'step-test', image_homme:'step/start.png',
    media:{
      homme:{images:[{key:'depart',url:'',path:'step/start.png'}],video:{path:'step/demo.mp4'}},
      femme:{images:['step/alternate.png']},
    },
  },
});
const replacement = JSON.parse(JSON.stringify(edit.sessions))[0].corps[0];
assert.equal(replacement['Séries'],4);
assert.equal(replacement.sourceExerciseId,'step-test');
const requests = [];
const alternate = await resolveExerciseMediaReferences(replacement,'homme',async path => {
  requests.push(path);
  return path==='step/alternate.png' ? 'https://example.test/alternate.png' : null;
});
assert.deepEqual(requests,['step/start.png','step/demo.mp4','step/alternate.png']);
assert.equal(alternate.media.homme.images.length,0);
assert.equal(alternate.media.femme.images[0].key,'depart');
assert.equal(alternate.media.femme.images[0].url,'https://example.test/alternate.png');
const recovered = await resolveExerciseMediaReferences(replacement,'homme',async path => 'https://example.test/'+path);
assert.equal(recovered.media.homme.images[0].url,'https://example.test/step/start.png');
assert.equal(recovered.media.homme.video.url,'https://example.test/step/demo.mp4');
const incomplete = await resolveExerciseMediaReferences({
  media:{homme:{images:[{key:'depart',url:''}]}}, image_homme:'https://example.test/legacy.png',
},'homme',async()=>null);
assert.equal(incomplete.media.homme.images[0].url,'https://example.test/legacy.png');
console.log('PASS exercise presentation: strings, arrays, objects, source ID, translated enrichment, prescription, path-only media, failure and unsafe URL handling');
