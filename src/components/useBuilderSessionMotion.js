import { useLayoutEffect, useRef } from "react";

export function movedIndex(index, from, to) {
  if (index == null) return index;
  if (index === from) return to;
  if (from < index && index <= to) return index - 1;
  if (to <= index && index < from) return index + 1;
  return index;
}

const timing = { duration: 400, easing: "cubic-bezier(.22,.74,.24,1)" };
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useBuilderTabMotion(activeTab, panel) {
  const strip = useRef(null);
  const pending = useRef(null);
  const animations = useRef([]);

  function cancel() {
    animations.current.forEach(animation => animation.cancel());
    animations.current = [];
    pending.current = null;
  }

  function prepare(next) {
    const rect = strip.current?.querySelector("[data-session-pill]")?.getBoundingClientRect();
    cancel();
    if (rect) pending.current = { rect, direction: Math.sign(next - activeTab) };
  }

  useLayoutEffect(() => cancel, []);

  useLayoutEffect(() => {
    const row = strip.current;
    const pill = row?.querySelector("[data-session-pill]");
    const origin = pending.current;
    pending.current = null;
    if (!pill) return;
    const bounds = row.getBoundingClientRect();
    const target = pill.getBoundingClientRect();
    const delta = Math.min(0, target.left - bounds.left) || Math.max(0, target.right - bounds.right);
    if (delta) row.scrollLeft += delta;
    if (!origin || reduced() || !pill.animate || !target.width) return;

    const end = pill.getBoundingClientRect();
    const offset = origin.rect.left - end.left;
    const dy = origin.rect.top - end.top;
    animations.current = [pill.animate([
      { transform: `translate(${offset}px, ${dy}px) scaleX(${origin.rect.width / end.width})` },
      { transform: "translate(0, 0) scaleX(1)" },
    ], timing)];
    if (panel?.current) {
      const sign = getComputedStyle(row).direction === "rtl" ? -1 : 1;
      const x = sign * origin.direction * Math.min(150, panel.current.offsetWidth * .28);
      animations.current.push(panel.current.animate([
        { transform: `translateX(${x}px)`, opacity: .2 },
        { transform: "translateX(0)", opacity: 1 },
      ], timing));
    }

  }, [activeTab, panel]);

  return { strip, prepare, cancel, animations };
}

// The strip clips overflow. Fly a non-interactive label above it, without
// moving the actual draggable or delaying creation of the new session.
function flySession(source, node, label) {
  const end = node.getBoundingClientRect();
  const dx = source.left + source.width / 2 - end.left - end.width / 2;
  const dy = source.top + source.height / 2 - end.top - end.height / 2;
  const copy = document.createElement("span");
  copy.setAttribute("aria-hidden", "true");
  copy.textContent = label;
  Object.assign(copy.style, {
    position: "fixed", zIndex: "1800", pointerEvents: "none",
    left: end.left + "px", top: end.top + "px", width: end.width + "px", height: end.height + "px",
    display: "grid", placeItems: "center", borderRadius: "999px",
    background: "var(--chakra-colors-action, #111827)", color: "white",
    border: "1px solid var(--chakra-colors-blue-400)", boxShadow: "0 8px 20px #0f172a33",
    fontWeight: "600", fontSize: "14px", whiteSpace: "nowrap",
  });
  document.body.append(copy);
  const flight = copy.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: .35 },
    { transform: `translate(${dx * .55}px, ${dy * .5 - 36}px) scale(.85)`, opacity: 1, offset: .45 },
    { transform: "translate(0, 0) scale(1)", opacity: 1, offset: .86 },
    { transform: "translate(0, 0) scale(1)", opacity: 0 },
  ], { duration: 720, easing: "cubic-bezier(.36,.1,.24,1)" });
  const remove = () => copy.remove();
  flight.finished.then(remove, remove);
  return flight;
}

const sessionItems = "[data-session-tag], [data-session-add]";
const shrinkMs = 560;

// Animate a visual copy only. The draft can be saved immediately after deletion.
function shrinkSession(row, tab, rect) {
  const parent = row.parentElement;
  const bounds = parent.getBoundingClientRect();
  const copy = tab.cloneNode(true);
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  for (const attr of copy.getAttributeNames()) {
    if (attr.startsWith("data-") || ["role", "tabindex", "aria-describedby"].includes(attr)) {
      copy.removeAttribute(attr);
    }
  }
  copy.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
  Object.assign(copy.style, {
    position: "absolute", pointerEvents: "none", zIndex: "3",
    top: rect.top - bounds.top + "px", left: rect.left - bounds.left + "px",
    width: rect.width + "px", height: rect.height + "px",
  });
  parent.append(copy);
  const animation = copy.animate([
    { transform: "scale(1)", opacity: 1 },
    { transform: "scale(.68)", opacity: 1, offset: .5 },
    { transform: "scale(0)", opacity: 0 },
  ], { duration: shrinkMs, easing: "cubic-bezier(.36,.08,.56,1)", fill: "forwards" });
  const remove = () => copy.remove();
  animation.finished.then(remove, remove);
  return animation;
}

export function useBuilderSessionMotion(activeTab, sessions, exerciseListRef) {
  const panel = useRef(null);
  const drop = useRef(null);
  const { strip, prepare, cancel, animations } = useBuilderTabMotion(activeTab, panel);

  function prepareRemoval(index) {
    cancel();
    const row = strip.current;
    if (!row?.animate || reduced()) return;
    const items = [...row.querySelectorAll(sessionItems)];
    const positions = items.map(item => item.getBoundingClientRect());
    const [rect] = positions.splice(index, 1);
    animations.current.push(shrinkSession(row, items[index], rect));
    drop.current = { positions };
  }

  useLayoutEffect(() => {
    const destination = drop.current;
    drop.current = null;
    if (!destination) return;
    if (destination.positions) {
      // The scroll offset can change too, particularly when removing the last tab.
      strip.current?.querySelectorAll(sessionItems).forEach((item, index) => {
        const before = destination.positions[index];
        const after = item.getBoundingClientRect();
        if (!before || !after.width) return;
        const dx = before.left - after.left + (before.width - after.width) / 2;
        if (Math.abs(dx) < .5 && before.width === after.width) return;
        animations.current.push(item.animate([
          { transform: `translateX(${dx}px) scaleX(${before.width / after.width})` },
          { transform: "translateX(0) scaleX(1)" },
        ], { ...timing, delay: shrinkMs, fill: "backwards" }));
      });
      return;
    }
    const node = destination.session
      ? strip.current?.querySelectorAll("[data-session-tag]")[destination.index]
      : exerciseListRef.current?.querySelectorAll("[data-builder-row]")[destination.index]?.firstElementChild;
    // Pangea restores focus by positional id on the next frame.
    const frame = destination.keyboard && node ? requestAnimationFrame(() => {
      if (strip.current?.contains(document.activeElement)) node.focus();
    }) : null;
    const animate = !reduced() && node?.animate;
    if (animate && destination.source) {
      const add = strip.current.querySelector("[data-session-add]");
      const rtl = getComputedStyle(strip.current).direction === "rtl";
      if (add) {
        const tabRect = node.getBoundingClientRect();
        const addRect = add.getBoundingClientRect();
        const shift = rtl ? tabRect.right - addRect.right : tabRect.left - addRect.left;
        animations.current.push(add.animate([
          { transform: `translateX(${shift}px)` },
          { transform: "translateX(0)" },
        ], { delay: 120, duration: 430, fill: "backwards", easing: timing.easing }));
      }
      // Only the flying label is visible until it lands in the new slot.
      animations.current.push(node.animate([
        { opacity: 0 }, { opacity: 1 },
      ], { delay: 480, duration: 210, fill: "backwards" }));
      animations.current.push(flySession(destination.source, node, destination.label));
    }
    const flash = animate && node.animate([
      { boxShadow: "0 0 0 3px rgba(49,130,206,.55)" },
      { boxShadow: "0 0 0 7px rgba(49,130,206,0)" },
    ], { duration: 550, delay: destination.source ? 620 : 0, easing: "ease-out" });
    if (flash) animations.current.push(flash);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [sessions, exerciseListRef, strip, animations]);

  return { strip, panel, prepare, prepareRemoval, cancel, drop };
}
