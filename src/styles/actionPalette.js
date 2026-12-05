// Keep both palettes for visual comparison; changing this key restores black.
export const actionPalettes = {
  black: {
  action: { default: "#111827", _dark: "#475569" },
  actionHover: { default: "#1F2937", _dark: "#526176" },
  actionPressed: { default: "#030712", _dark: "#334155" },
  actionBorder: { default: "transparent", _dark: "#94A3B8" },
  actionInk: { default: "#111827", _dark: "#F8FAFC" },
  actionSoftBorder: { default: "rgba(17,24,39,0.22)", _dark: "rgba(255,255,255,0.22)" },
  actionTint: { default: "rgba(17,24,39,0.10)", _dark: "rgba(255,255,255,0.10)" },
  actionTintHover: { default: "rgba(17,24,39,0.14)", _dark: "rgba(255,255,255,0.16)" },
},
  blue: {
    action: { default: "#1D4ED8", _dark: "#1D4ED8" },
    actionHover: { default: "#1E40AF", _dark: "#1E40AF" },
    actionPressed: { default: "#1E3A8A", _dark: "#1E3A8A" },
    actionInk: { default: "#1D4ED8", _dark: "#93C5FD" },
    actionSoftBorder: { default: "rgba(29,78,216,0.22)", _dark: "rgba(147,197,253,0.22)" },
    actionTint: { default: "rgba(29,78,216,0.08)", _dark: "rgba(147,197,253,0.12)" },
    actionTintHover: { default: "rgba(29,78,216,0.14)", _dark: "rgba(147,197,253,0.20)" },
  },
};
export const activeActionPalette = "black";
export const actionPalette = actionPalettes[activeActionPalette];
