import { getAudioContext, primeFeedbackAudio, triggerFeedbackVibration } from "../../utils/feedback.js";
import { localSessionStorage } from "../../utils/privateStorage.js";

const soundOn = () => localSessionStorage.getItem("BYL_PLAYER_SOUND") !== "false";
let lastTick = -Infinity;

// A separate short envelope keeps dial clicks from cutting off timer cues.
export async function dialTick() {
  const now = performance.now();
  if (now - lastTick < 32) return;
  lastTick = now;
  if (localSessionStorage.getItem("BYL_PLAYER_HAPTICS") !== "false") triggerFeedbackVibration(7);
  if (!soundOn()) return;
  try {
    const audio = getAudioContext();
    if (!audio) return;
    if (audio.state !== "running") {
      const ready = await primeFeedbackAudio({ userGesture: true });
      if (!ready || now !== lastTick || performance.now() - now > 80 || !soundOn()) return;
    }
    const at = audio.currentTime;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.frequency.setValueAtTime(1650, at);
    oscillator.frequency.exponentialRampToValueAtTime(650, at + 0.016);
    envelope.gain.setValueAtTime(0.085, at);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.023);
    oscillator.connect(envelope);
    envelope.connect(audio.destination);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    oscillator.start(at);
    oscillator.stop(at + 0.024);
  } catch { /* Optional audio must never interrupt a gesture. */ }
}

const pixelsPerStep = 48;

// Project the neighbouring values around the dial. Reuse its faces
// while dragging and only commit the chosen value once the wheel settles.
export function attachSwipe(wheel, dial, signal) {
  const input = wheel.parentElement.previousElementSibling;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let drag, frame, timeout, position, faces, spacing;
  let coasting, lastSlot;
  let direction = 1;
  let anchor, firstStep, lastStep;
  const vertical = Boolean(dial.verticalOnly);

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
  }

  function reset() {
    stop();
    if (coasting) document.removeEventListener("pointerdown", stopOutside, true);
    coasting = undefined;
    drag = position = undefined;
    delete wheel.dataset.dial;
  }

  function prepare(base) {
    stop();
    anchor = base;
    lastSlot = 0;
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
    if ((drag || coasting) && center !== lastSlot) dialTick();
    lastSlot = center;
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
    if (base === next) return;
    dialTick();
    if (motion.matches) return;
    const from = position == null ? 0 : position - Math.round((base - anchor) / dial.params.step);
    prepare(base);
    spin(from, Math.sign(next - base), 420);
  };

  function valid(original) {
    const current = dial.params;
    return !input.disabled && !signal.aborted &&
      ["setNumber", "value", "step", "minimum", "maximum"].every(key => current[key] === original[key]);
  }

  function settle() {
    const original = coasting;
    const slot = Math.round(position);
    const next = numberAt(slot);
    reset();
    if (slot && valid(original)) dial.params.onChange(next);
  }

  function stopOutside(event) {
    if (event.target !== input) settle();
  }

  function coast(original, target) {
    const from = position;
    const startTime = performance.now();
    const duration = Math.min(900, 260 + Math.abs(target - from) * 74);
    coasting = original;
    document.addEventListener("pointerdown", stopOutside, true);
    function tick(now) {
      if (!valid(original) || document.hidden) return reset();
      const t = Math.min(1, Math.max(0, (now - startTime) / duration));
      draw(target + (from - target) * (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(tick);
      else settle();
    }
    frame = requestAnimationFrame(tick);
  }

  function start(event) {
    if (coasting) {
      event.preventDefault();
      settle();
      return;
    }
    if (input.disabled || input.matches(":focus")) return reset();
    if (event.touches && event.touches.length !== 1) return reset();
    const { clientX, clientY } = event.touches?.[0] ?? event;
    reset();
    if (soundOn()) void primeFeedbackAudio({ userGesture: true });
    drag = { x: clientX, y: clientY, pointer: event.pointerId, ...dial.params,
      time: event.timeStamp, offset: 0, speed: 0 };
  }

  function move(event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    if (event.touches && event.touches.length !== 1) return reset();
    const point = event.touches?.[0] ?? event;
    const dx = drag.x - point.clientX;
    const dy = drag.y - point.clientY;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
      // Reject a cross-axis gesture before capturing it or starting inertia.
      const along = Math.abs(vertical ? dy : dx);
      const across = Math.abs(vertical ? dx : dy);
      if (along <= across || (event.touches && !event.cancelable)) return reset();
      drag.active = true;
      dial.onStart?.();
      prepare(Number(drag.value || 0));
    }
    if (event.cancelable) event.preventDefault();
    const offset = (vertical ? dy : direction * dx) / pixelsPerStep;
    const dt = event.timeStamp - drag.time;
    if (dt > 0) {
      const speed = (offset - drag.offset) / Math.max(dt, 8);
      drag.speed = dt > 100 ? 0 : speed * 0.75 + drag.speed * 0.25;
      drag.time = event.timeStamp;
      drag.offset = offset;
    }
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
    if (!valid(drag)) return reset();
    const original = drag;
    const { slot, speed, time } = original;
    drag = undefined;
    // A held or slow drag is a precise adjustment. A flick can coast up to eight steps.
    if (!motion.matches && event.timeStamp - time < 75 && Math.abs(speed) > 0.009) {
      const extra = Math.max(-8, Math.min(8, speed * 165));
      const target = Math.min(lastStep, Math.max(firstStep, Math.round(position + extra)));
      if (target !== slot) return coast(original, target);
    }
    const next = numberAt(slot);
    spin(position, slot, 160);
    if (slot && next !== Number(original.value)) dial.params.onChange(next);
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
