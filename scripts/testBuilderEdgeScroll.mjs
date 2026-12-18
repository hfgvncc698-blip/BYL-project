import assert from "node:assert/strict";
import { edgeSpeed, startEdgeScroll } from "../src/components/builderEdgeScroll.js";

assert.equal(edgeSpeed(350, 70, 650), 0);
assert.ok(edgeSpeed(645, 70, 650) > edgeSpeed(580, 70, 650));
assert.equal(edgeSpeed(75, 70, 650), -edgeSpeed(645, 70, 650));

const handlers = new Map();
const frames = new Map();
let id = 0;
let time = 0;
globalThis.window = {
  innerHeight: 700,
  addEventListener(name, fn) { handlers.set(name, fn); },
  removeEventListener(name, fn) { if (handlers.get(name) === fn) handlers.delete(name); },
};
globalThis.document = { scrollingElement: {} };
globalThis.requestAnimationFrame = fn => { frames.set(++id, fn); return id; };
globalThis.cancelAnimationFrame = key => frames.delete(key);
function advance(count) {
  for (let n = 0; n < count; n++) {
    time += 16;
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach(fn => fn(time));
  }
}
let position = 0;
const target = {
  getBoundingClientRect: () => ({ top: 70, bottom: 900 }),
  get scrollTop() { return position; },
  set scrollTop(y) { position = Math.max(0, Math.min(3500, y)); },
};
const list = { closest: () => target };
const stop = startEdgeScroll(list, 350);
advance(1);
assert.equal(frames.size, 0);
handlers.get("touchmove")({ touches: [{ clientY: 695 }] });
advance(120);
assert.ok(position > 1500);
advance(200);
assert.equal(position, 3500);
assert.equal(frames.size, 0);
handlers.get("mousemove")({ clientY: 75 });
advance(120);
assert.ok(position < 2000);
handlers.get("pointermove")({ clientY: 300 });
const middle = position;
advance(10);
assert.equal(position, middle);
handlers.get("touchend")();
stop();
assert.equal(handlers.size, 0);
for (const end of ["mouseup", "blur", "touchcancel", "keydown"]) {
  startEdgeScroll(list, 695);
  handlers.get(end)({ key: "Escape" });
  advance(10);
  assert.equal(position, middle);
  assert.equal(handlers.size, 0);
  assert.equal(frames.size, 0);
}
console.log("PASS builder edge scrolling, stationary touch, reversal, limits and cleanup");
