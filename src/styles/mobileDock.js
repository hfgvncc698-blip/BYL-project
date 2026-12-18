// Lower the iPhone dock without pushing it off-screen when the inset disappears.
const isIPhone = /\biPhone\b/i.test(globalThis.navigator?.userAgent || '');
export const MOBILE_NAV_BOTTOM = isIPhone
  ? 'max(0.5rem, calc(env(safe-area-inset-bottom, 0px) - 15px))'
  : 'max(0.5rem, env(safe-area-inset-bottom, 0px))';
// Navigation is 60px minimum + 16px padding + 2px border; reserve 96px.
export const MOBILE_MESSAGING_BOTTOM = `calc(${MOBILE_NAV_BOTTOM} + 6rem)`;
export const MOBILE_MESSAGING_MAX_HEIGHT = `calc(100dvh - ${MOBILE_NAV_BOTTOM} - 7rem - env(safe-area-inset-top, 0px))`;

// Raised dark surfaces distinguish persistent controls from page content.
export const MOBILE_DOCK_DARK = Object.freeze({
  surface: '#1E293B',
  border: '#64748B',
  selected: '#64748B',
  selectedHover: '#526278',
  actionBorder: '#94A3B8',
  messaging: '#CBD5E1',
  messagingHover: '#E2E8F0',
  messagingPressed: '#94A3B8',
  messagingInk: '#0F172A',
});

// SimpleGrid has one space-1 gap between each pair of equal columns.
export function dockSelection(columns, index, background) {
  const step = `(100% + 0.25rem) / ${columns}`;
  return {
    position: "relative",
    "--dock-index": index,
    '[dir="rtl"] &': { "--dock-index": columns - 1 - index },
    "&::before": {
      content: index < 0 ? "none" : '""',
      position: "absolute",
      pointerEvents: "none",
      insetBlock: 0,
      left: `calc(${step} * var(--dock-index))`,
      width: `calc(${step} - 0.25rem)`,
      borderRadius: "18px",
      background,
      transitionProperty: "none",
      "@media (prefers-reduced-motion: no-preference)": {
        transition: "left 260ms cubic-bezier(.22,.75,.25,1)",
      },
    },
    // Invert the light-mode labels only where the moving indicator crosses them.
    "& > a": {
      mixBlendMode: background === MOBILE_DOCK_DARK.selected ? "normal" : "difference",
      color: "white",
      "&:hover, &:active": { color: "white", background: "rgba(255,255,255,0.07)" },
      "@media (forced-colors: active)": {
        mixBlendMode: "normal",
        "&[aria-current=page]": { outline: "2px solid Highlight" },
      },
    },
  };
}

export const newActionIcon = open => ({
  transitionProperty: "none",
  transform: open ? "rotate(45deg)" : "rotate(0deg)",
  "@media (prefers-reduced-motion: no-preference)": { transition: "transform 180ms ease-out" },
});
