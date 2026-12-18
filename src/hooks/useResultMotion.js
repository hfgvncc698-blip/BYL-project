import { useLayoutEffect, useRef } from "react";

const desktopMotion = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const timing = { duration: 260, easing: "ease-out" };

function stop(positions) {
  for (const item of positions.values()) item.animation?.cancel();
}

// React keeps the DOM nodes for stable keys. Measure layout without transforms,
// then animate only the displacement, leaving hover and focus styles intact.
export function useResultMotion(signature) {
  const container = useRef(null);
  const previous = useRef(null);

  useLayoutEffect(() => {
    const media = window.matchMedia(desktopMotion);
    function reset() {
      if (previous.current) stop(previous.current.positions);
      previous.current = null;
    }
    media.addEventListener("change", reset);
    return () => {
      media.removeEventListener("change", reset);
      reset();
    };
  }, []);

  useLayoutEffect(() => {
    const root = container.current;
    const last = previous.current;
    if (last?.root === root && last.signature === signature) return;
    if (!root || !root.animate || !window.matchMedia(desktopMotion).matches) {
      if (last) stop(last.positions);
      previous.current = null;
      return;
    }

    const positions = new Map();
    const width = root.offsetWidth;
    // The exercise bank appends batches indefinitely. Bound layout work to
    // the first results shown when its filters scroll back to the top.
    for (const node of root.children) {
      if (node.tagName === "IMG" || node.hidden || !node.offsetHeight) continue;
      positions.set(node, { x: node.offsetLeft, y: node.offsetTop });
      if (positions.size === 48) break;
    }
    previous.current = { root, signature, positions, width };
    if (!last) return;
    // Carry interrupted movement forward when typing several characters.
    for (const old of last.positions.values()) {
      if (old.animation?.playState !== "running" || !old.dx && !old.dy) continue;
      const remaining = 1 - old.animation.effect.getComputedTiming().progress;
      old.x += old.dx * remaining;
      old.y += old.dy * remaining;
    }
    stop(last.positions);
    if (last.root !== root || last.width !== width) return;
    for (const [node, item] of positions) {
      const old = last.positions.get(node);
      if (!old) {
        item.animation = node.animate([{ opacity: 0 }, { opacity: 1 }], timing);
        continue;
      }
      item.dx = old.x - item.x;
      item.dy = old.y - item.y;
      if (!item.dx && !item.dy) continue;
      item.animation = node.animate([
        { translate: `${item.dx}px ${item.dy}px` },
        { translate: "0px 0px" },
      ], timing);
    }
  });
  return container;
}
