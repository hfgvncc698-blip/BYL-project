import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Only transitions inside the same assessment wait for the workflow bar.
const nutritionStep = /^([/]clients[/][^/]+[/]nutrition[/][^/]+)(?:[/](food-survey|ration|menu))?[/]?$/;

// Inside Suspense so the entrance starts when the lazy route is visible.
// Never key or duplicate the route tree: search, hashes and edits keep their state.
export default function RouteEntrance({ mainRef, skip }) {
  const { pathname, key } = useLocation();
  const action = useNavigationType();
  const previous = useRef(null);

  useLayoutEffect(() => {
    const index = window.history.state?.idx;
    const from = previous.current;
    previous.current = { pathname, index };
    const main = mainRef.current;
    if (skip || !from || from.pathname === pathname || !main?.animate || !main.firstElementChild) return;

    delete main.dataset.nutritionFrom;
    const target = pathname.match(nutritionStep);
    const origin = target && from.pathname.match(nutritionStep);
    if (origin && origin[1] === target[1]) {
      main.dataset.nutritionFrom = origin[2] || "bilan";
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const backwards = action === "POP" && !(index > from.index);
    // Relative offsets preserve the viewport reference of fixed descendants.
    const animation = main.animate([
      { position: "relative", insetInlineStart: backwards ? "-40px" : "40px", opacity: 0.32 },
      { position: "relative", insetInlineStart: "0px", opacity: 1 },
    ], { duration: 380, easing: "cubic-bezier(.25,.55,.3,1)" });
    const cancel = () => animation.cancel();
    reduced.addEventListener?.("change", cancel);
    return () => {
      reduced.removeEventListener?.("change", cancel);
      cancel();
    };
  }, [action, key, pathname, mainRef, skip]);

  return null;
}
