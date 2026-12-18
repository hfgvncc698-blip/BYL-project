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
    attachSwipe(wheel, { params }, controller.signal);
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
    controller.abort();
  }
}
console.log("Metric swipe: minimum, cancellation and single commit verified in both motion modes.");
