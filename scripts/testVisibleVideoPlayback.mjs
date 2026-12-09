import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {observeVisibleVideo} from '../src/utils/visibleVideoPlayback.js';

const doc = new EventTarget();
doc.visibilityState = 'visible';
const win = new EventTarget();
let intersect, disconnected = false;
win.IntersectionObserver = class {
  constructor(callback) { intersect = callback; }
  observe() {}
  disconnect() { disconnected = true; }
};
const video = new EventTarget();
let plays = 0, paused = true, resolvePlay;
video.currentTime = 0;
video.play = () => { plays++; paused = false; return new Promise(resolve => { resolvePlay = resolve; }); };
video.pause = () => { paused = true; };
const stop = observeVisibleVideo(video, {document:doc,window:win});
assert.equal(plays, 0, 'offscreen media never starts decoding');
intersect([{isIntersecting:true}]);
assert.equal(plays, 1);
doc.visibilityState = 'hidden';
doc.dispatchEvent(new Event('visibilitychange'));
assert.equal(paused, true);
resolvePlay();
await Promise.resolve();
assert.equal(paused, true, 'late play completion cannot restart background playback');
video.currentTime = 11;
video.dispatchEvent(new Event('timeupdate'));
assert.equal(video.currentTime, 11, 'background loop does no work');
doc.visibilityState = 'visible';
doc.dispatchEvent(new Event('visibilitychange'));
assert.equal(paused, false);
video.dispatchEvent(new Event('timeupdate'));
assert.equal(video.currentTime, 0, 'visible demo still loops');
intersect([{isIntersecting:false}]);
assert.equal(paused, true, 'scrolling away pauses video');
intersect([{isIntersecting:true}]);
win.dispatchEvent(new Event('pagehide'));
assert.equal(paused, true);
win.dispatchEvent(new Event('pageshow'));
assert.equal(paused, false, 'returning from suspended page resumes visible demo');
stop();
assert.equal(disconnected, true);
assert.equal(paused, true);
const before = plays;
doc.dispatchEvent(new Event('visibilitychange'));
win.dispatchEvent(new Event('pageshow'));
video.dispatchEvent(new Event('ended'));
assert.equal(plays, before, 'cleanup removes all callbacks');
const fallback = new EventTarget();
const fallbackStop = observeVisibleVideo(video,{document:doc,window:fallback});
assert.equal(paused, false, 'browser without observer still renders media');
fallbackStop();

for (const page of ['ProgramView', 'AutoProgramPreview']) {
const source = readFileSync(new URL(`../src/components/${page}.jsx`,import.meta.url),'utf8');
assert.ok(source.includes('observeVisibleVideo(video)'));
assert.ok(!source.includes('preloadVideo(') && !source.includes('preloadImage('), 'no duplicate session-wide preloads');
assert.ok(!source.includes('loading="eager"') && !source.includes('fetchpriority="high"'));
assert.ok(!source.includes('autoPlay') && !source.includes('preload="auto"'));
assert.ok(source.includes('<VStack align="stretch" spacing={2} flex="1">'), 'exercise text remains mounted independently of media visibility');
}
console.log('PASS visible/background playback, suspension/return, loop, cleanup, fallback and bounded Program View media loading');
