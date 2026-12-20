import assert from "node:assert/strict";
import { attachSwipe } from "../src/components/session/metricSwipe.js";

globalThis.document = { createElement: () => ({ style: {} }) };
globalThis.getComputedStyle = () => ({ fontSize: "16px", direction: "ltr" });
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};

for (const reduced of [true, false]) {
  globalThis.window = { matchMedia: () => ({ matches: reduced, addEventListener() {} }) };
  for (const [value, step, minimum] of [[10, 15, 0], [0.1, 0.25, 0], [2, 1, 1], [5, 10, 0], [0.5, 0.25, 0]]) {
    const handlers = {};
    const input = {
      matches: () => false,
      setPointerCapture(id) { assert.equal(id, 1); },
      addEventListener(type, handler) { handlers[type] = handler; },
    };
    const wheel = {
      parentElement: { previousElementSibling: input },
      style: {}, dataset: {}, clientWidth: 220,
      replaceChildren(...nodes) { this.nodes = nodes; },
    };
    const updates = [];
    const params = { format: String, value, step, minimum, onChange: next => updates.push(next) };
    const controller = new AbortController();
    const dial = { params };
    attachSwipe(wheel, dial, controller.signal);
    const swipe = () => {
      handlers.touchstart({ touches: [{ clientX: 0, clientY: 0 }] });
      handlers.touchmove({ touches: [{ clientX: 112, clientY: 0 }], cancelable: true, preventDefault() {} });
    };
    swipe();
    handlers.touchcancel();
    swipe();
    const visible = wheel.nodes.filter(node => !node.hidden).map(node => Number(node.textContent));
    assert.equal(visible.filter(n => n === minimum).length, 1);
    assert.ok(visible.every(n => n >= minimum));
    assert.deepEqual(updates, []);
    handlers.touchend({ preventDefault() {} });
    assert.deepEqual(updates, [minimum]);
    updates.length = 0;
    const mouse = { pointerType: "mouse", button: 0, pointerId: 1, isPrimary: true,
      clientX: 0, clientY: 100, preventDefault() {} };
    controller.abort();
    for (const verticalOnly of [false, true]) {
      const axisController = new AbortController();
      attachSwipe(wheel, { params, verticalOnly }, axisController.signal);
      const along = delta => verticalOnly ? { clientY: 100 - delta } : { clientX: -delta };
      const across = verticalOnly ? { clientX: 120 } : { clientY: -20 };
      const touch = point => ({ touches: [{ clientX: 0, clientY: 100, ...point }], cancelable: true, preventDefault() {} });
      handlers.touchstart(touch({}));
      handlers.touchmove({ ...touch(across), preventDefault: () => assert.fail("cross-axis scroll blocked") });
      handlers.touchmove(touch(along(96)));
      handlers.touchend(touch({}));
      handlers.pointerdown(mouse);
      handlers.pointermove({ ...mouse, ...across });
      handlers.pointerup(mouse);
      assert.equal(wheel.dataset.dial, undefined);
      assert.deepEqual(updates, []);
      params.maximum = value + step * 2;
      handlers.pointerdown(mouse);
      handlers.pointermove({ ...mouse, ...along(55) });
      assert.equal(wheel.dataset.dial, verticalOnly ? "vertical" : "horizontal");
      handlers.pointermove({ ...mouse, ...along(240) });
      assert.deepEqual(updates, []);
      handlers.pointerup(mouse);
      assert.deepEqual(updates.splice(0), [params.maximum]);

      handlers.pointerdown(mouse);
      handlers.pointermove({ ...mouse, ...along(-150) });
      handlers.lostpointercapture(mouse);
      handlers.pointerup(mouse);
      assert.deepEqual(updates, []);

      handlers.touchstart(touch({}));
      handlers.touchmove(touch(along(48)));
      handlers.touchend(touch(along(48)));
      assert.deepEqual(updates.splice(0), [+(value + step).toFixed(8)]);
      handlers.touchstart(touch({}));
      handlers.touchmove(touch(along(-200)));
      handlers.touchend(touch(along(-200)));
      assert.deepEqual(updates.splice(0), [minimum]);
      axisController.abort();
    }
  }
}
console.log("Metric swipe: both axes, mouse, touch, bounds, cancellation and single commit verified in both motion modes.");

// Simulate timed flicks and inspect the preview before the single final commit.
let frame, clicks = 0, pulses = 0, now = 0;
const prefs = new Map();
const motion = new EventTarget();
globalThis.performance = { now: () => now };
globalThis.requestAnimationFrame = fn => { frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { frame = undefined; };
globalThis.document = Object.assign(new EventTarget(), { createElement: () => ({ style: {} }) });
const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
globalThis.window = {
  matchMedia: () => motion,
  localStorage: { getItem: key => prefs.get(key) },
  navigator: { userAgent: "Android", vibrate(ms) { assert.equal(ms, 7); pulses++; } },
  AudioContext: class {
    state = "running";
    currentTime = 0;
    createGain() { return { gain: param, connect() {} }; }
    createOscillator() {
      return { frequency: param, connect() {}, start() { clicks++; }, stop() {} };
    }
  },
};
const handlers = {}, changes = [];
const input = {
  matches: () => false,
  addEventListener(type, fn) { handlers[type] = fn; },
};
const wheel = {
  parentElement: { previousElementSibling: input }, style: {}, dataset: {},
  clientHeight: 64, clientWidth: 200, replaceChildren() {},
};
const controller = new AbortController();
const params = { format: String, value: 10, step: 1, minimum: 0, maximum: 15, onChange: n => changes.push(n) };
attachSwipe(wheel, { params, verticalOnly: true }, controller.signal);
const touch = y => ({ timeStamp: now, touches: [{ clientX: 0, clientY: y }], cancelable: true, preventDefault() {} });
const flick = (hold = 0) => {
  now += 1000;
  handlers.touchstart(touch(96));
  now += 40;
  handlers.touchmove(touch(0));
  now += hold;
  handlers.touchend(touch(0));
};
flick();
assert.deepEqual(changes, []);
now += 95;
frame(now);
assert.deepEqual(changes, []);
assert.equal(clicks, 2);
assert.equal(pulses, 2);
now += 900;
frame(now);
assert.deepEqual(changes.splice(0), [15]);
assert.equal(frame, undefined);
flick();
now += 95;
frame(now);
handlers.touchstart(touch(30));
assert.deepEqual(changes.splice(0), [13], "touch brakes at visible slot");
assert.equal(frame, undefined);
flick(120);
assert.deepEqual(changes.splice(0), [12], "a held gesture does not coast");
flick();
params.value = 6;
frame(now + 950);
assert.deepEqual(changes, [], "a stale gesture cannot change a different value");
motion.matches = true;
clicks = pulses = 0;
prefs.set("BYL_PLAYER_SOUND", "false");
flick();
assert.deepEqual(changes.splice(0), [8]);
assert.deepEqual([clicks, pulses], [0, 1]);
prefs.set("BYL_PLAYER_SOUND", "true");
prefs.set("BYL_PLAYER_HAPTICS", "false");
flick();
assert.deepEqual([clicks, pulses], [1, 1]);
motion.matches = false;
flick();
controller.abort();
assert.equal(frame, undefined);
console.log("Dial momentum, braking, stale values, unmount and independent cue preferences passed.");
