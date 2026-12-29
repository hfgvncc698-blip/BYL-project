import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveExerciseMediaReferences } from '../src/utils/exercisePresentation.js';

// Exercise the preview's actual extraction and cache with a synthetic Storage SDK.
const source = readFileSync(new URL('../src/components/AutoProgramPreview.jsx', import.meta.url), 'utf8');
function section(start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return source.slice(a, b);
}
let denied = true;
let calls = 0;
const resolve = new Function('resolveExerciseMediaReferences', 'storage', 'getStorage', 'storageRef',
  'getDownloadURL', 'resolvedStorageUrlCache',
  section('const isAbsoluteUrl =', 'async function resolveImageCandidatesToUrls') +
  section('function normalizeUrl(v)', 'function getExerciseCacheKey') +
  section('async function resolvePreviewMedia', 'function ExerciseMediaPanel') +
  ';return resolvePreviewMedia'
)(resolveExerciseMediaReferences, {}, () => ({}), (_, path) => ({ bucket: 'mock', path }),
  async ({path}) => {
    calls++;
    if (denied) throw Error('offline');
    return 'https://example.test/' + path;
  }, new Map());
const exercise = { media: { homme: {
  images: [{ key: 'depart', path: 'start.png' }, { key: 'arrivee', path: 'end.png' }],
  video: { path: 'clip.mp4' },
} } };
const before = JSON.stringify(exercise);
assert.deepEqual(await resolve(exercise, 'homme'), []);
assert.equal(calls, 3);
denied = false;
const both = await Promise.all([resolve(exercise, 'homme'), resolve(exercise, 'homme')]);
assert.equal(both[0].length, 3);
assert.deepEqual(...both);
assert.equal(calls, 6);
assert.equal(JSON.stringify(exercise), before);
const mixed = structuredClone(exercise);
mixed.media.homme.images[0].url = 'https://example.test/direct.png';
assert.equal((await resolve(mixed, 'homme')).length, 3);
assert.equal(calls, 6);
assert.deepEqual(await resolve({ image_homme: 'https://firebasestorage.googleapis.com/.../example.png' }, 'homme'), []);
assert.equal((await resolve({ image_femme: 'historical.png' }, 'femme')).length, 1);
assert.deepEqual(await resolve(null, 'homme'), []);
console.log('PASS preview media');
