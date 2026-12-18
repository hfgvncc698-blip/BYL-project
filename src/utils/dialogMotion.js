// Portals mount after the activating click. Keep only the geometry, never the DOM node.
export function installDialogMotion() {
  let origin;
  function capture(event) {
    origin = null;
    const trigger = event.target.closest?.('button, [role="button"], [role="menuitem"], a, [aria-haspopup], [tabindex="0"]');
    if (!trigger || trigger.matches(':disabled,[aria-disabled="true"]')) return;
    const rect = trigger.getBoundingClientRect();
    if (rect.width && rect.height) origin = { rect, at: performance.now() };
  }

  function position(event) {
    if (event.animationName !== "bylDialogEnter") return;
    const source = origin;
    origin = null;
    if (!source || performance.now() - source.at > 1000) return;
    const dialog = event.target;
    // Layout offsets exclude both the entry transform and Chakra's initial scale.
    const { offsetWidth: w, offsetHeight: h, offsetLeft, offsetTop, offsetParent } = dialog;
    if (!w || !h) return;
    const parent = offsetParent?.getBoundingClientRect();
    const { left, top, width, height } = source.rect;
    const x = left + (width - w) / 2 - offsetLeft - (parent?.left ?? 0);
    const y = top + (height - h) / 2 - offsetTop - (parent?.top ?? 0);
    dialog.style.setProperty("--byl-origin", `translate(${x}px,${y}px) scale(${width / w},${height / h})`);
  }

  document.addEventListener("click", capture, true);
  document.addEventListener("animationstart", position, true);
  return () => {
    document.removeEventListener("click", capture, true);
    document.removeEventListener("animationstart", position, true);
  };
}
