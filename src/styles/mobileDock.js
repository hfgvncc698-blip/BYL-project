// Keep the home-indicator inset without adding a second margin on iPhone.
export const MOBILE_NAV_BOTTOM = 'max(0.5rem, env(safe-area-inset-bottom, 0px))';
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
