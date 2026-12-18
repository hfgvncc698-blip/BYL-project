const pixelsPerStep = 48;

// Project the neighbouring values around the dial. Reuse its faces
// while dragging and only commit the chosen value when the finger lifts.
export function attachSwipe(wheel, dial, signal) {
  const input = wheel.parentElement.previousElementSibling;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let drag, frame, timeout, position, faces, spacing;
  let direction = 1;
  let anchor, firstStep, lastStep, vertical;

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
  }

  function reset() {
    stop();
    drag = position = undefined;
    delete wheel.dataset.dial;
  }

  function prepare(base, upright = false) {
    vertical = upright;
    stop();
    anchor = base;
    wheel.dataset.dial = vertical ? "vertical" : "horizontal";
    direction = getComputedStyle(input.parentElement).direction === "rtl" ? -1 : 1;
    const { format, minimum, step } = dial.params;
    // Keep a full slot for zero even when the last decrement is partial
    // (for example 10 seconds remaining with a 15-second step).
    firstStep = Math.floor((minimum - base) / step);
    lastStep = Math.ceil(((dial.params.maximum ?? Infinity) - base) / step);
    const chars = Math.max(...[0, 1, 2, 3].map(i => format(+(base + i * step).toFixed(8)).length));
    const width = wheel.clientWidth;
    const compact = chars > 3 || width < (chars === 3 ? 155 : 105);
    spacing = vertical ? 0.39 : compact ? 0.37 : 0.205;
    const size = parseFloat(getComputedStyle(input).fontSize);
    wheel.style.fontSize = Math.min(size, vertical ? wheel.clientHeight * 0.36 : width * spacing / (chars * 0.56)) + "px";
    if (!faces) {
      faces = Array.from({ length: 7 }, () => document.createElement("span"));
      wheel.replaceChildren(...faces);
    }
  }

  function numberAt(slot) {
    if (slot === firstStep) return dial.params.minimum;
    if (slot === lastStep) return dial.params.maximum;
    return +(anchor + slot * dial.params.step).toFixed(8);
  }

  function draw(offset) {
    position = Math.min(lastStep, Math.max(firstStep, offset));
    const { format } = dial.params;
    const center = Math.round(position);
    const angle = spacing > 0.3 ? 0.81 : 0.5;
    faces.forEach((face, index) => {
      const slot = center + index - 3;
      const distance = slot - position;
      const theta = distance * angle * (vertical ? 1 : direction);
      if (slot < firstStep || slot > lastStep || Math.abs(theta) >= 1.47 || (motion.matches && Math.abs(distance) > 0.01)) {
        face.hidden = true;
        return;
      }
      face.hidden = false;
      const label = format(numberAt(slot));
      if (face.textContent !== label) face.textContent = label;
      const x = 100 * spacing * Math.sin(theta) / Math.sin(angle);
      const depth = Math.cos(theta);
      face.style.transform = vertical
        ? `translateY(${x}%) rotateX(${-theta}rad) scale(${0.68 + 0.32 * depth})`
        : `translate(${x}%, ${(1 - depth) * 11}px) rotateY(${theta}rad) scale(${0.68 + 0.32 * depth})`;
      face.style.opacity = depth ** 1.65;
    });
  }

  function spin(from, to, duration) {
    if (motion.matches) return reset();
    stop();
    const { setNumber } = dial.params;
    const start = performance.now();
    function tick(now) {
      if (setNumber !== dial.params.setNumber) return reset();
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      draw(from + (to - from) * (1 - Math.cos(Math.PI * t)) / 2);
      if (t < 1) frame = requestAnimationFrame(tick);
      else timeout = setTimeout(reset, 480);
    }
    tick(start);
  }

  dial.roll = next => {
    const base = Number(dial.params.value || 0);
    if (base === next || motion.matches) return;
    const from = position == null ? 0 : position - Math.round((base - anchor) / dial.params.step);
    prepare(base);
    spin(from, Math.sign(next - base), 420);
  };

  function start(event) {
    if (input.disabled || input.matches(":focus")) return reset();
    if (event.touches && event.touches.length !== 1) return reset();
    const { clientX, clientY } = event.touches?.[0] ?? event;
    reset();
    drag = { x: clientX, y: clientY, pointer: event.pointerId, ...dial.params };
  }

  function move(event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    if (event.touches && event.touches.length !== 1) return reset();
    const point = event.touches?.[0] ?? event;
    const dx = drag.x - point.clientX;
    const dy = drag.y - point.clientY;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
      const upright = Math.abs(dy) >= Math.abs(dx);
      if ((!upright && dial.verticalOnly) || (event.touches && !event.cancelable)) return reset();
      drag.active = true;
      dial.onStart?.();
      prepare(Number(drag.value || 0), upright);
    }
    if (event.cancelable) event.preventDefault();
    const offset = (vertical ? dy : direction * dx) / pixelsPerStep;
    drag.slot = Math.min(lastStep, Math.max(firstStep, Math.round(offset)));
    draw(motion.matches ? drag.slot : offset);
  }

  function end(event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    if (!drag.active) {
      reset();
      if (!event.touches) input.focus();
      return;
    }
    event.preventDefault();
    const { value, setNumber, slot, step, minimum, maximum } = drag;
    const current = dial.params;
    if (input.disabled || current.setNumber !== setNumber || current.value !== value ||
        current.step !== step || current.minimum !== minimum || current.maximum !== maximum) return reset();
    const next = numberAt(slot);
    drag = undefined;
    spin(position, slot, 160);
    if (slot && next !== Number(value)) current.onChange(next);
  }

  const events = {
    touchstart: start, touchmove: move, touchend: end, touchcancel: reset, focus: reset,
    pointerdown(event) {
      if (event.pointerType === "touch" || event.button !== 0 || !event.isPrimary) return;
      start(event);
      if (!drag) return;
      event.preventDefault();
      input.setPointerCapture(event.pointerId);
    },
    pointermove: move,
    pointerup: end,
    lostpointercapture(event) {
      if (drag && drag.pointer === event.pointerId) reset();
    },
  };
  for (const [type, handler] of Object.entries(events)) {
    input.addEventListener(type, handler, { passive: false, signal });
  }
  signal.addEventListener("abort", reset, { once: true });
  motion.addEventListener("change", reset, { signal });
}
