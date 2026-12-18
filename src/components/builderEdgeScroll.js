// Use the handle position: a tall card's centre may never enter the edge zone.
export function edgeSpeed(y, top, bottom) {
  const edge = Math.min(140, Math.max(72, (bottom - top) * .17), (bottom - top) / 2);
  if (edge <= 0) return 0;
  const distance = Math.min(y - top, bottom - y);
  if (distance >= edge) return 0;
  const intensity = 1 - Math.max(0, distance) / edge;
  return (y < (top + bottom) / 2 ? -1 : 1) * (75 + 975 * intensity ** 2);
}

export function startEdgeScroll(list, initialY) {
  const target = list.closest("[data-builder-scroll-container]") || document.scrollingElement;
  let frame = null;
  let lastTime = null;
  let y = initialY;
  const moves = ["mousemove", "touchmove", "pointermove"];
  const ends = ["mouseup", "pointerup", "touchend", "touchcancel", "blur", "pagehide"];

  function tick(time) {
    frame = null;
    const rect = target === document.scrollingElement
      ? { top: 0, bottom: window.innerHeight }
      : target.getBoundingClientRect();
    const speed = edgeSpeed(y, Math.max(0, rect.top), Math.min(window.innerHeight, rect.bottom));
    const elapsed = Math.min(32, time - (lastTime ?? time - 16));
    const previous = target.scrollTop;
    if (speed) target.scrollTop += Math.sign(speed) * Math.max(1, Math.abs(speed) * elapsed / 1000);
    if (target.scrollTop !== previous) {
      lastTime = time;
      frame = requestAnimationFrame(tick);
    } else {
      lastTime = null;
    }
  }

  function move(event) {
    y = event.touches?.[0]?.clientY ?? event.clientY;
    if (frame === null && Number.isFinite(y)) frame = requestAnimationFrame(tick);
  }

  function onKey(event) {
    if (event.key === "Escape") stop();
  }

  function stop() {
    window.removeEventListener("keydown", onKey, true);
    if (frame !== null) cancelAnimationFrame(frame);
    moves.forEach(name => window.removeEventListener(name, move, true));
    ends.forEach(name => window.removeEventListener(name, stop, true));
  }

  window.addEventListener("keydown", onKey, true);
  moves.forEach(name => window.addEventListener(name, move, { capture: true, passive: true }));
  ends.forEach(name => window.addEventListener(name, stop, true));
  if (Number.isFinite(y)) frame = requestAnimationFrame(tick);
  return stop;
}
