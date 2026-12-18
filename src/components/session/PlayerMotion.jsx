import React, { useLayoutEffect, useRef } from "react";
import { CircularProgress, usePrefersReducedMotion } from "@chakra-ui/react";
import { AnimatePresence, motion, useIsPresent } from "framer-motion";

const turn = {
  enter: direction => ({ rotateY: direction * 45 }),
  exit: direction => ({ rotateY: direction * -45 }),
};

function ExercisePanel({ direction, children }) {
  const present = useIsPresent();
  return (
    <motion.div
      inert={present ? undefined : ""}
      custom={direction}
      variants={turn}
      initial="enter"
      animate={{ rotateY: 0 }}
      exit="exit"
      transition={{ duration: direction ? 0.3 : 0, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}

export function ExerciseTransition({ index, view, children }) {
  const reduced = usePrefersReducedMotion();
  const previous = useRef({ index, direction: 1 });
  const direction = Math.sign(index - previous.current.index) || previous.current.direction;
  useLayoutEffect(() => { previous.current = { index, direction }; }, [index, direction]);
  return (
    <div className="player-turn">
      <AnimatePresence mode="wait" initial={false} custom={reduced ? 0 : direction}>
        <ExercisePanel key={`${index}:${view}`} direction={reduced ? 0 : direction}>{children}</ExercisePanel>
      </AnimatePresence>
    </div>
  );
}

export function PlayerGauge({ target, duration, currentSet, children, ...props }) {
  const gauge = useRef(null);
  const previous = useRef(currentSet);
  const present = useIsPresent();
  const reduced = usePrefersReducedMotion();
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = currentSet;
    if (!present || reduced || from === currentSet) return;
    const root = gauge.current;
    rollNumber(root.querySelector(".player-wheel"), from, currentSet);
    // Keep the new set legible through ready → effort, independently of clock ticks.
    root.dataset.showSet = "";
    const hide = () => { delete root.dataset.showSet; };
    const timeout = setTimeout(hide, 1100);
    return () => { clearTimeout(timeout); hide(); };
  }, [currentSet, present, reduced]);

  useLayoutEffect(() => {
    const root = gauge.current;
    const ring = root.querySelector(".chakra-progress__indicator");
    if (reduced || !present || !target || !duration || !ring?.animate) return;
    // Same wall-clock deadline as the voice, including a resumed or edited timer.
    const remaining = target - Date.now();
    if (remaining <= 0) return;
    const length = ring.getTotalLength();
    const gap = length * Math.min(1, remaining / (duration * 1000));
    const fill = ring.animate([
      { strokeDasharray: `${length - gap} ${gap}`, opacity: 1 },
      { strokeDasharray: `${length} 0`, opacity: 1 },
    ], { duration: remaining });
    const pulse = root.animate([
      { scale: 1 }, { scale: 1.05, offset: 0.1 }, { scale: 1, offset: 0.26 }, { scale: 1 },
    ], { duration: 1000, delay: remaining - 3000, iterations: 3 });
    return () => { fill.cancel(); pulse.cancel(); };
  }, [target, duration, reduced, present]);

  return (
    <CircularProgress ref={gauge} {...props}
      sx={{ "& .chakra-progress__indicator": { transition: "none" } }}>
      {children}
    </CircularProgress>
  );
}

// The gauge keeps its vertical transition independently of the metric dial.
function rollNumber(wheel, from, to) {
  if (!wheel?.animate) return;
  wheel.getAnimations().forEach(animation => animation.cancel());
  const up = to > from;
  wheel.dataset.top = up ? from : to;
  wheel.dataset.bottom = up ? to : from;
  const frames = [{ transform: "none" }, { transform: "translateY(-100%)" }];
  const roll = wheel.animate(up ? frames : frames.reverse(), {
    duration: 560, easing: "ease-in-out",
  });
  roll.onfinish = () => { delete wheel.dataset.top; delete wheel.dataset.bottom; };
}

export function FinishMark() {
  return (
    <svg aria-hidden="true" className="player-finish-mark" viewBox="0 0 52 52" width="52" height="52">
      <circle cx="26" cy="26" r="25" fill="currentColor" fillOpacity=".14" />
      <path d="M14 26l8 8 16-17" stroke="currentColor" strokeWidth="4" fill="none"
        strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
    </svg>
  );
}
