import { useLayoutEffect, useRef } from "react";
import { SimpleGrid } from "@chakra-ui/react";

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)");

export function DashboardCount({ value }) {
  const visual = useRef(null);
  const current = useRef(0);
  useLayoutEffect(() => {
    const node = visual.current;
    if (!node) return;
    const preference = reduceMotion();
    const start = current.current;
    let frame;
    const show = number => {
      current.current = number;
      node.textContent = String(number);
    };
    const finish = () => {
      cancelAnimationFrame(frame);
      show(value);
    };
    if (preference.matches || value <= start) return finish();
    const began = performance.now();
    const tick = now => {
      const t = Math.max(0, Math.min(1, (now - began) / 800));
      show(Math.floor(start + (value - start) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    show(start);
    frame = requestAnimationFrame(tick);
    preference.addEventListener?.("change", finish);
    return () => {
      cancelAnimationFrame(frame);
      preference.removeEventListener?.("change", finish);
    };
  }, [value]);

  if (!Number.isSafeInteger(value) || value < 0) return value;
  // The actual number reserves space and remains the only accessible value.
  return <span className="byl-count"><span>{value}</span><span aria-hidden="true" ref={visual} /></span>;
}

// Animate the existing grid, preserving focus, scroll and drag targets.
export function useWeekSlide(week, selector) {
  const root = useRef(null);
  const previous = useRef(week);
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = week;
    if (last == null || week == null || last === week) return;
    const node = selector ? root.current?.querySelector(selector) : root.current;
    const preference = reduceMotion();
    if (!node?.animate || preference.matches) return;
    const distance = (week > last ? 1 : -1) * (getComputedStyle(node).direction === "rtl" ? -48 : 48);
    const animation = node.animate([
      { translate: distance + "px", opacity: 0.45 },
      { translate: "0px", opacity: 1 },
    ], { duration: 300, easing: "cubic-bezier(.25,.55,.3,1)" });
    const cancel = () => animation.cancel();
    preference.addEventListener?.("change", cancel);
    return () => {
      preference.removeEventListener?.("change", cancel);
      cancel();
    };
  }, [week, selector]);
  return root;
}

export function DashboardWeek({ week, selected, color, children }) {
  const grid = useWeekSlide(week);
  return (
    <div className="byl-week-window">
      <SimpleGrid ref={grid} columns={7} spacing="0.375rem" position="relative">
        <span key={week} aria-hidden="true" className="byl-day"
          style={{ "--day": selected, color }} />
        {children}
      </SimpleGrid>
    </div>
  );
}
