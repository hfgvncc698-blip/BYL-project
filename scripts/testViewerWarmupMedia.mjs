import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalogPresentation, splitCatalogId } from '../src/utils/catalogPresentation.js';
import { getPlayerExerciseSourceId } from '../src/utils/playerExerciseEditing.js';
import { hasExerciseMediaReferences, mergeExercisePresentation, resolveExerciseMediaReferences } from '../src/utils/exercisePresentation.js';

// Exercise the viewer's lookup, cache and second merge with an in-memory catalogue.
const src = readFileSync(new URL('../src/components/ProgramView.jsx', import.meta.url), 'utf8');
const section = (start, end) => {
  const a = src.indexOf(start), b = src.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return src.slice(a, b);
};
let calls = 0, offline = true;
const sdk = {
  splitCatalogId, getPlayerExerciseSourceId, mergeExercisePresentation, catalogPresentation,
  hasExerciseMediaReferences, db: {}, collection: (_, name) => name,
  query: (...args) => args, where: (...args) => args, limit: n => n,
  firestoreExerciseCache: new Map(), firestoreExercisePromiseCache: new Map(),
  exerciseMediaCacheRef: { current: new Map() },
  async getDocs([collection, [field, op, id]]) {
    calls++;
    assert.deepEqual([collection, field, op], ['ergometre', 'id', '==']);
    if (offline) throw Error('offline');
    const media = Object.fromEntries(['homme', 'femme'].map(sex => [sex, {
      images: ['depart', 'arrivee'].map(key => ({ key, path: id + '/' + sex + '-' + key + '.png' })),
      video: { path: id + '/' + sex + '.mp4' },
    }]));
    return { empty: false, docs: [{ id: 'doc-' + id, data: () => ({ id, media, series: 999 }) }] };
  },
};
const run = new Function(...Object.keys(sdk),
  section('function getExerciseCacheKey(', 'async function findExerciseVariantDoc(') +
  'return async allExercises => {' +
  section('const tasks = allExercises.map(', 'const entries = await Promise.all(tasks)') +
  'return Promise.all(tasks); }'
)(...Object.values(sdk));
const mock = 'https://firebasestorage.googleapis.com/v0/b/mon-projet.appspot.com/o/example.jpg';
const plans = [
  { id: 'ER901', image_homme: mock, image_femme: mock },
  { id: 'ER902', media: { homme: { images: [{ key: 'depart', url: mock }] } } },
  { id: 'ER903', media: { femme: { images: [{ key: 'unknown', path: 'old.jpg' }] } } },
].map((ex, index) => ({ ...ex, series: index + 1, nom: 'Warm-up ' + index }));
const original = JSON.stringify(plans);
await run([plans[0]]);
offline = false;
for (const plan of plans) {
  const [[, enriched]] = await run([plan]);
  const displayed = catalogPresentation(mergeExercisePresentation(plan, enriched));
  assert.equal(displayed.series, plan.series);
  for (const sex of ['homme', 'femme']) {
    const { media } = await resolveExerciseMediaReferences(displayed, sex, async p => 'https://example.test/' + p);
    assert.equal(media[sex].images.length, 2);
    assert.equal(media[sex].video.url, 'https://example.test/' + plan.id + '/' + sex + '.mp4');
  }
}
await run([...plans, { id: 'ER904', image_homme: 'https://example.test/photo.png' }]);
assert.equal(calls, 4);
assert.equal(JSON.stringify(plans), original);
console.log('PASS viewer warm-ups, retry, cached return and valid media');
