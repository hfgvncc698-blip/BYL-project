import assert from 'node:assert/strict';
import { observeVideoPlayback } from '../src/utils/videoPlayback.js';
class Emitter {
  listeners = new Map();
  addEventListener(k, fn) { const s = this.listeners.get(k) || new Set(); s.add(fn); this.listeners.set(k, s); }
  removeEventListener(k, fn) { this.listeners.get(k)?.delete(fn); }
  emit(k) { for (const fn of this.listeners.get(k) || []) fn(); }
}
class Video extends Emitter {
  paused = true; readyState = 4; currentTime = 12; plays = 0;
  play() { this.plays++; this.paused = false; this.emit('play'); return Promise.resolve(); }
  pause() { this.paused = true; this.emit('pause'); }
}
const doc = new Emitter(); doc.hidden = false; globalThis.document = doc;
let observer;
globalThis.IntersectionObserver = class {
  constructor(fn) { this.fn = fn; observer = this; }
  observe(video) { this.video = video; }
  show(visible) { this.fn([{target:this.video,isIntersecting:visible}]); }
  disconnect() { this.disconnected = true; }
};
const settle = async () => { for (let i=0;i<8;i++) await Promise.resolve(); };
let ready = 0, errors = 0;
const v = new Video(); v.readyState = 1; // metadata-only preload must still start when visible
let stop = observeVideoPlayback(v, {onPlayable:()=>ready++,onError:()=>errors++});
await settle(); assert.equal(v.plays,0,'offscreen previews must not start');
observer.show(true); await settle(); assert.equal(v.paused,false);
observer.show(false); assert.equal(v.paused,true);
observer.show(true); await settle(); assert.equal(v.currentTime,12);
doc.hidden=true; doc.emit('visibilitychange'); assert.equal(v.paused,true);
doc.hidden=false; doc.emit('visibilitychange'); await settle(); assert.equal(v.paused,false);
assert.equal(ready,1); v.emit('error'); assert.equal(errors,1);
stop(); assert.equal(v.paused,true); assert.equal(observer.disconnected,true);
assert.equal([...v.listeners.values()].reduce((n,s)=>n+s.size,0),0);
assert.equal(doc.listeners.get('visibilitychange').size,0);
// A controlled player's manual pause survives hiding and returning.
const modal = new Video(); stop=observeVideoPlayback(modal,{controlled:true});
observer.show(true); await settle(); modal.pause();
observer.show(false); observer.show(true); modal.emit('canplay'); await settle();
assert.equal(modal.paused,true); assert.equal(modal.currentTime,12);
await modal.play(); observer.show(false); observer.show(true); await settle();
assert.equal(modal.paused,false,'resume only if playing before leaving'); stop();
// A late play resolution cannot leave a hidden preview playing.
const late = new Video(); let resolvePlay;
late.play=()=>new Promise(resolve=>{ resolvePlay=()=>{late.paused=false;resolve();}; });
stop=observeVideoPlayback(late); observer.show(true); await settle(); observer.show(false);
resolvePlay(); await settle(); assert.equal(late.paused,true); stop();
const rapid = new Video(); let rejectPlay;
rapid.play=()=> { rapid.plays++; if (rapid.plays===1) return new Promise((_,reject)=>{rejectPlay=reject;}); rapid.paused=false; return Promise.resolve(); };
stop=observeVideoPlayback(rapid); observer.show(true); await settle(); observer.show(false); observer.show(true);
rejectPlay(Object.assign(new Error('interrupted'),{name:'AbortError'})); await settle();
assert.equal(rapid.plays,2); assert.equal(rapid.paused,false); stop();
for (const name of ['AbortError','NotAllowedError']) {
 const blocked = new Video(); blocked.play=()=>Promise.reject(Object.assign(new Error(name),{name}));
 stop=observeVideoPlayback(blocked,{onError:()=>errors++}); observer.show(true); await settle(); stop();
}
assert.equal(errors,1,'play interruption/policy must not mark valid media broken');
delete globalThis.IntersectionObserver;
const fallback = new Video(); fallback.readyState = 1; stop=observeVideoPlayback(fallback); await settle(); assert.equal(fallback.paused,false); stop();
console.log('PASS: visible-only playback, hidden-tab pause, manual controls/seek, late promises, policy interruptions, cleanup and no-IO fallback.');
