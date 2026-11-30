// A small shared hierarchy: prominence comes from size, space and contrast,
// rather than making every label or number heavier than its neighbours.
export const appFontWeights = {
  body: 400,
  label: 500,
  title: 900,
  metric: 600,
  action: 600,
  emphasis: 700,
};

export const appTextStyles = {
  pageTitle: {
    fontSize: { base: "1.5rem", md: "1.875rem" },
    fontWeight: "title", lineHeight: 1.15, letterSpacing: "-0.025em",
  },
  sectionTitle: {
    fontSize: "1.25rem", fontWeight: "title", lineHeight: 1.25, letterSpacing: "-0.015em",
  },
  metric: {
    fontSize: "2rem", fontWeight: "metric", lineHeight: 1.1,
    letterSpacing: "-0.025em", fontVariantNumeric: "tabular-nums",
  },
  label: { fontSize: "0.875rem", fontWeight: "label", lineHeight: 1.4 },
  body: { fontSize: "1rem", fontWeight: "body", lineHeight: 1.5 },
  caption: { fontSize: "0.875rem", fontWeight: "body", lineHeight: 1.5 },
};
