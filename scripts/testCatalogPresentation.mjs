import assert from 'node:assert/strict';
import { catalogPresentation as show, splitCatalogId } from '../src/utils/catalogPresentation.js';
import { mergeExercisePresentation, resolveExerciseMediaReferences as resolve } from '../src/utils/exercisePresentation.js';

const stale = { homme: { video: { url: 'https://example.test/old.mp4' } } };
const assigned = { __collection: 'training', id: 'T384', media: stale, series: 3 };
const plank = { ...assigned, docId: 'Gainage_abdominal_lesté' };
const crunch = { ...assigned, docId: 'Crunch_machine_unilatéral' };
const legacy = { ...assigned, __docId: 'T384', nom: 'Gainage abdominal lesté' };
const confirmed = { ...assigned, __docId: plank.docId, nom: legacy.nom };
assert.equal(show(mergeExercisePresentation(legacy, confirmed)).media.femme.images.length, 1);
assert.deepEqual(show(mergeExercisePresentation({ ...legacy, nom: 'Crunch machine unilatéral' }, confirmed)).media, {});
assert.equal(legacy.__docId, 'T384');
for (const pair of [[plank, crunch], [crunch, plank]]) {
  const cache = new Map(pair.map(ex => [splitCatalogId(ex), show(ex).media]));
  assert.equal(cache.size, 2);
  assert.deepEqual(cache.get(crunch.docId), {});
  assert.equal(cache.get(plank.docId).homme.images[0].path, 'Exercices/T384/homme-depart.png');
}
assert.equal(splitCatalogId(assigned), '');
assert.deepEqual(show(assigned).media, {});
assert.deepEqual(show({ ...assigned, nom: 'Gainage abdominal lesté' }).media, {});
assert.deepEqual(show({ ...crunch, __docId: plank.docId }).media, {});
assert.equal(show({ ...plank, id: 'player_1', exerciseId: 'T384' }).series, 3);
for (const sex of ['homme', 'femme']) {
  for (const [id, source] of [['T020', 'T020'], ['T379', 'T031'], ['ER010', 'ER011']]) {
    const input = { id, media: stale };
    const before = JSON.stringify(input);
    const safe = show(input);
    const offline = await resolve(safe, sex, async () => '');
    assert.ok(!offline.media[sex].images.some(photo => photo.url));
    const online = await resolve(safe, sex, async path => 'https://example.test/' + path);
    const bucket = online.media[sex];
    assert.equal(bucket.images[0].url, 'https://example.test/Exercices/' + source + '/' + sex + '-depart.png');
    assert.equal(bucket.images.length, id === 'ER010' ? 1 : 2);
    assert.equal(bucket.video?.path, id === 'ER010' ? undefined : 'Exercices/' + source + '/' + sex + '.mp4');
    assert.equal(JSON.stringify(input), before);
  }
}
assert.deepEqual(show({ id: 'T380', media: stale }).media.homme.video, stale.homme.video);
assert.deepEqual(show({ id: 'T379', __collection: 'custom', media: stale }).media.homme.video, stale.homme.video);
const broken = show({ id: 'T378', image_homme: 'https://firebasestorage.googleapis.com/.../x',
  image_femme: 'https://firebasestorage.googleapis.com/v0/b/mon-projet.appspot.com/o/example',
  media: { homme: { images: [{ path: 'Exercices/T378/homme-depart.png' }] } } });
await resolve(broken, 'homme', async () => { throw Error('unexpected'); });
assert.deepEqual(broken.media.homme.images, []);
assert.ok(!broken.image_homme && !broken.image_femme);
for (const [path, key] of [['T353/homme-arivee', 'arrivee'], ['T334/homme-millieu-1', 'milieu-1'], ['C163/femme-arivee', 'arrivee']]) {
  const fixture = show({ media: { homme: { images: [{ key: 'depart', path: 'Exercices/' + path + '.png' }] } } });
  const result = await resolve(fixture, 'homme', async p => 'https://example.test/' + p);
  assert.equal(result.media.homme.images[0].key, key);
}
console.log('PASS catalog presentation');
