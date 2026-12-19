// Observe only. Native scrolling, zoom and interactive controls keep their gestures.
export function bindWorkflowSwipe(page, changeStep) {
  let start;
  const cancel = () => { start = null; };
  function begin(event) {
    cancel();
    if (event.touches.length !== 1 || event.defaultPrevented) return;
    const touch = event.touches[0];
    if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return;
    if (event.target.closest('input,textarea,select,button,a:not([data-workflow-step]),label,summary,[contenteditable],[role="button"],[role="slider"],[role="dialog"],[role="menu"],[draggable="true"]')) return;
    for (let node = event.target; node && node !== page; node = node.parentElement) {
      if (node.scrollWidth > node.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return;
    }
    start = touch;
  }
  function move(event) {
    if (!start) return;
    const touch = event.touches[0];
    if (event.touches.length !== 1 || event.defaultPrevented || Math.abs(touch.clientY - start.clientY) > 36) cancel();
  }
  function end(event) {
    const first = start;
    cancel();
    const last = event.changedTouches[0];
    if (!first || !last || event.touches.length || event.defaultPrevented || first.identifier !== last.identifier) return;
    const dx = last.clientX - first.clientX;
    const dy = Math.abs(last.clientY - first.clientY);
    if (Math.abs(dx) < 64 || dy > 36 || Math.abs(dx) < 2 * dy) return;
    const rtl = getComputedStyle(page).direction === "rtl";
    changeStep((dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
  }
  const listeners = { touchstart: begin, touchmove: move, touchend: end, touchcancel: cancel };
  for (const [type, handler] of Object.entries(listeners)) page.addEventListener(type, handler, { passive: true });
  return () => {
    for (const [type, handler] of Object.entries(listeners)) page.removeEventListener(type, handler);
  };
}
