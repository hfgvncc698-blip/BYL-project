import { actionPalette } from "./styles/actionPalette";
// src/theme.js
import { appFontWeights, appTextStyles } from "./styles/typography";
import { extendTheme } from "@chakra-ui/react";
import { alertAnatomy } from "@chakra-ui/anatomy";
import { createMultiStyleConfigHelpers } from "@chakra-ui/styled-system";
import { mode } from "@chakra-ui/theme-tools";

const isNeutralAccentScheme = (scheme) => !scheme || scheme === "blue" || scheme === "brand";
const brandProgressGradient = "linear-gradient(90deg, #1F5EFF 0%, #257CFF 52%, #00B8FF 100%)";
const { definePartsStyle, defineMultiStyleConfig } = createMultiStyleConfigHelpers(alertAnatomy.keys);

const alertVariantToast = definePartsStyle((props) => {
  const c = props.colorScheme || "blue";

  return {
    container: {
      bg: mode("rgba(255,255,255,0.96)", "rgba(11,16,27,0.96)")(props),
      color: mode("#111827", "#F8FAFC")(props),
      border: "1px solid",
      borderColor: mode("rgba(15,23,42,0.08)", "rgba(255,255,255,0.10)")(props),
      borderRadius: "18px",
      boxShadow: mode(
        "0 18px 40px rgba(15,23,42,0.12)",
        "0 18px 40px rgba(0,0,0,0.35)"
      )(props),
      backdropFilter: "blur(16px)",
      px: "3.5",
      py: "3",
      position: "relative",
      overflow: "hidden",
      _before: {
        content: '""',
        position: "absolute",
        right: "-18px",
        bottom: "-22px",
        w: "110px",
        h: "110px",
        borderRadius: "full",
        bg: `${c}.200`,
        opacity: mode(0.22, 0.18)(props),
        filter: "blur(28px)",
      },
    },
    title: {
      fontWeight: "title",
      letterSpacing: "-0.01em",
      lineHeight: "1.2",
      color: mode("#111827", "#F8FAFC")(props),
    },
    description: {
      color: mode("rgba(17,24,39,0.72)", "rgba(248,250,252,0.70)")(props),
      lineHeight: "1.4",
      fontSize: "sm",
      marginTop: "2px",
    },
    icon: {
      color: mode(`${c}.600`, `${c}.200`)(props),
      bg: mode(`${c}.50`, "rgba(255,255,255,0.08)")(props),
      border: "1px solid",
      borderColor: mode(`${c}.100`, "rgba(255,255,255,0.10)")(props),
      borderRadius: "999px",
      p: "1.5",
      boxSize: "9",
      marginEnd: "3",
      flexShrink: 0,
    },
    spinner: {
      color: mode(`${c}.600`, `${c}.200`)(props),
      marginEnd: "3",
      flexShrink: 0,
    },
  };
});

const alertTheme = defineMultiStyleConfig({
  variants: {
    toast: alertVariantToast,
  },
});

const theme = extendTheme({
  config: {
    initialColorMode: "system",
    useSystemColorMode: true,
  },
  fonts: {
    heading: "Inter, 'Segoe UI', sans-serif",
    body: "Inter, 'Segoe UI', sans-serif",
  },
  fontWeights: appFontWeights,
  textStyles: appTextStyles,
  radii: {
    panel: "24px",
    card: "22px",
    control: "18px",
    pill: "999px",
  },
  colors: {
    brand: {
      50: "#EFF6FF",
      100: "#DBEAFE",
      200: "#BFDBFE",
      300: "#93C5FD",
      400: "#60A5FA",
      500: "#3B82F6",
      600: "#2563EB",
      700: "#1D4ED8",
      800: "#1E40AF",
      900: "#1E3A8A",
    },
    mint: {
      400: "#34D399",
      500: "#10B981",
      600: "#059669",
    },
  },
  shadows: {
    glass: "0 4px 20px rgba(15,23,42,0.045)",
    glassDark: "0 20px 60px rgba(0,0,0,0.35)",
    soft: "0 12px 30px rgba(15,23,42,0.08)",
    softDark: "0 12px 30px rgba(0,0,0,0.30)",
  },
  semanticTokens: {
    colors: {
      appBg: { default: "#F6F9FC", _dark: "#0B1120" },
      surface: { default: "#FFFFFF", _dark: "#111827" },
      surfaceStrong: { default: "#FFFFFF", _dark: "#111827" },
      surfaceMuted: { default: "rgba(15,23,42,0.04)", _dark: "rgba(255,255,255,0.06)" },
      borderSubtle: { default: "rgba(15,23,42,0.08)", _dark: "rgba(255,255,255,0.10)" },
      borderAccent: { default: "rgba(15,23,42,0.14)", _dark: "rgba(255,255,255,0.18)" },
      textPrimary: { default: "#111827", _dark: "#F8FAFC" },
      textMuted: { default: "#526176", _dark: "#B8C4D4" },
      ...actionPalette,
      focusRing: { default: "#1D4ED8", _dark: "#93C5FD" },
      controlBorder: { default: "#7C8899", _dark: "#738197" },
      hoverAccent: { default: "rgba(15,23,42,0.06)", _dark: "rgba(255,255,255,0.10)" },
    },
  },
  layerStyles: {
    appShell: {
      bg: "appBg",
      backgroundImage: "none",
      color: "textPrimary",
    },
    glassPanel: {
      bg: "surfaceStrong", border: "1px solid", borderColor: "borderSubtle",
      borderRadius: "panel", boxShadow: "glass", position: "relative", overflow: "hidden",
    },
    glassCard: {
      bg: "surfaceStrong",
      backgroundImage: "none",
      border: "1px solid",
      borderColor: "borderSubtle",
      borderRadius: "card",
      boxShadow: "glass",
      backdropFilter: "none",
      position: "relative",
      overflow: "hidden",
    },
    glassTile: {
      bg: "surfaceMuted", border: "1px solid", borderColor: "borderSubtle",
      borderRadius: "20px", position: "relative", overflow: "hidden",
    },
    menuItem: {
      borderRadius: "control",
      border: "1px solid",
      borderColor: "borderSubtle",
      transition: "background-color 140ms ease, border-color 140ms ease, color 140ms ease",
      _hover: {
        bg: "hoverAccent",
        color: "textPrimary",
        transform: "none",
        boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.10)",
      },
    },
  },
  styles: {
    global: (props) => ({
      "html, body, #root": { minHeight: "100%" },
      "html, body": {
        overflowX: "clip",
      },
      "#root": {
        position: "relative",
        minHeight: "100%",
        // Keep the app root out of the scroll-container chain so viewport
        // sticky panels (notably the nutrition live summary) can follow the
        // page. The html/body rule above still clips horizontal overflow.
        overflowX: "visible",
        overflowY: "visible",
      },
      body: {
        bg: mode("#F6F9FC", "#0B1120")(props),
        backgroundImage: "none",
        fontOpticalSizing: "auto",
        lineHeight: 1.5,
        color: mode("#111827", "#F8FAFC")(props),
      },
      "a[href]:not(.chakra-button):hover, a[href]:not(.chakra-button):focus-visible": {
        textDecoration: "underline",
        textUnderlineOffset: "0.18em",
      },
      "*::placeholder": {
        color: "textMuted",
        opacity: 1,
      },
      ":where(a, button, input, select, textarea, summary, [tabindex]):focus-visible": {
        outline: "2px solid var(--chakra-colors-focusRing)",
        outlineOffset: "3px",
      },
      "button, a, input, select, textarea, summary, [role=button]": { touchAction: "manipulation" },
      "[id]": { scrollMarginTop: "6rem" },
      ".chakra-button:not(:disabled):active": { filter: "brightness(0.94)" },
      ".chakra-button, .chakra-menu__menuitem, .chakra-tabs__tab": { WebkitTapHighlightColor: "transparent" },
      "@media (pointer: coarse)": {
        ".chakra-button, .chakra-tabs__tab, .chakra-menu__menuitem, .chakra-modal__close-btn, .chakra-drawer__close-btn": {
          minHeight: "2.75rem", minWidth: "2.75rem",
        },
        ".chakra-input, .chakra-select, .chakra-textarea": { fontSize: "max(1rem, 16px)" },
      },
      "@media (prefers-reduced-motion: reduce)": {
        "*, *::before, *::after": {
          animationDuration: "0.01ms !important", animationIterationCount: "1 !important",
          transitionDuration: "0.01ms !important", scrollBehavior: "auto !important",
        },
      },
      "@media (prefers-reduced-transparency: reduce)": {
        "nav, .chakra-menu__menu-list, .chakra-modal__content, .chakra-drawer__content, .chakra-alert": {
          background: "var(--chakra-colors-surfaceStrong) !important", backdropFilter: "none !important",
        },
      },
      "@media (prefers-contrast: more)": {
        ".chakra-input, .chakra-select, .chakra-textarea, .chakra-button, .chakra-card, .chakra-modal__content": {
          borderColor: "currentColor", borderWidth: "1px",
        },
      },
      "::selection": {
        background: mode("rgba(15,23,42,0.16)", "rgba(255,255,255,0.22)")(props),
      },
    }),
  },
  components: {
    Button: {
      baseStyle: {
        fontWeight: "action",
        borderRadius: "14px",
        transition: "background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease, scale var(--byl-press-duration, 100ms) ease-out",
        _focusVisible: { outline: "2px solid", outlineColor: "focusRing", outlineOffset: "3px", boxShadow: "none" },
        _disabled: { opacity: 0.55, cursor: "not-allowed", boxShadow: "none" },
      },
      sizes: {
        md: { h: "2.75rem", minW: "2.75rem", fontSize: "sm", px: 4 },
        lg: { h: "3rem", minW: "3rem", fontSize: "md", px: 5 },
      },
      variants: {
        link: {
          textUnderlineOffset: "0.18em",
          _hover: { textDecoration: "underline" },
          _focusVisible: { textDecoration: "underline", outline: "2px solid", outlineColor: "focusRing", outlineOffset: "3px" },
        },
        programPrimary: (props) => {
          const bg = mode("action", "#F8FAFC")(props);
          return {
            bg,
            color: mode("white", "#111827")(props),
            border: "none",
            _hover: { bg: mode("actionHover", "#E2E8F0")(props), _disabled: { bg } },
            _active: { bg: mode("actionPressed", "#CBD5E1")(props) },
          };
        },
        solid: (props) => ({
          bg: props.colorScheme === "red" ? "#B91C1C" : "action",
          color: "white",
          border: props.colorScheme === "red" ? "none" : mode("none", "1px solid")(props),
          borderColor: props.colorScheme === "red" ? "transparent" : "actionBorder",
          boxShadow: "none",
          _hover: { bg: props.colorScheme === "red" ? "#991B1B" : "actionHover", _disabled: { bg: props.colorScheme === "red" ? "#B91C1C" : "action" } },
          _active: { bg: props.colorScheme === "red" ? "#7F1D1D" : "actionPressed" },
        }),
        outline: (props) => ({
          bg: mode("rgba(15,23,42,0.04)", "#1B2535")(props),
          border: "1px solid",
          borderColor: mode("rgba(15,23,42,0.08)", "#738197")(props),
          color: props.colorScheme === "red" ? mode("#B91C1C", "#FCA5A5")(props) : mode("gray.900", "white")(props),
          _hover: {
            bg: mode("rgba(15,23,42,0.07)", "rgba(255,255,255,0.10)")(props),
            borderColor: mode("rgba(15,23,42,0.12)", "#94A3B8")(props),
          },
        }),
        ghost: (props) => ({
          color: props.colorScheme === "red" ? mode("#B91C1C", "#FCA5A5")(props) : mode("gray.900", "white")(props),
          _hover: {
            bg: mode("rgba(15,23,42,0.06)", "rgba(255,255,255,0.10)")(props),
            color: props.colorScheme === "red" ? mode("#B91C1C", "#FCA5A5")(props) : mode("gray.900", "white")(props),
          },
        }),
      },
      defaultProps: {
        colorScheme: "brand",
      },
    },
    Heading: {
      baseStyle: {
        color: "textPrimary",
        fontWeight: "title",
        letterSpacing: "-0.02em",
      },
    },
    Card: {
      baseStyle: {
        container: {
          bg: "surfaceStrong",
          backgroundImage: "none",
          border: "1px solid",
          borderColor: "borderSubtle",
          borderRadius: "card",
          boxShadow: "glass",
          backdropFilter: "none",
          overflow: "hidden",
        },
      },
    },
    Alert: alertTheme,
    Menu: {
      baseStyle: {
        list: {
          bg: "surfaceStrong",
          borderColor: "borderSubtle",
          borderRadius: "panel",
          boxShadow: "glass",
          backdropFilter: "blur(16px)",
        },
        item: {
          borderRadius: "control",
          fontWeight: "600",
        },
      },
    },
    Modal: {
      baseStyle: () => ({
        closeButton: { minW: "2.75rem", minH: "2.75rem", top: 2, insetEnd: 2 },
        header: { paddingInlineEnd: "4rem", fontWeight: "title" },
        dialog: {
          borderRadius: "panel",
          bg: "surfaceStrong",
          border: "1px solid",
          borderColor: "borderSubtle",
          boxShadow: "glass",
        },
      }),
    },
    Input: {
      sizes: { md: { field: { h: "2.75rem" } } },
      variants: {
        outline: (props) => ({
          field: {
            bg: "surfaceStrong",
            borderColor: "controlBorder",
            borderRadius: "14px",
            _invalid: { borderColor: "red.500", boxShadow: "0 0 0 1px var(--chakra-colors-red-500)" },
            _hover: {
              borderColor: "focusRing",
            },
            _focusVisible: {
              borderColor: "focusRing",
              boxShadow: mode(
                "0 0 0 1px rgba(15,23,42,0.18)",
                "0 0 0 1px rgba(255,255,255,0.22)"
              )(props),
            },
          },
        }),
      },
    },
    Select: {
      sizes: { md: { field: { h: "2.75rem" } } },
      variants: {
        outline: (props) => ({
          field: {
            bg: "surfaceStrong",
            borderColor: "controlBorder",
            borderRadius: "14px",
            _invalid: { borderColor: "red.500", boxShadow: "0 0 0 1px var(--chakra-colors-red-500)" },
            _hover: {
              borderColor: "focusRing",
            },
            _focusVisible: {
              borderColor: "focusRing",
              boxShadow: mode(
                "0 0 0 1px rgba(15,23,42,0.18)",
                "0 0 0 1px rgba(255,255,255,0.22)"
              )(props),
            },
          },
        }),
      },
    },
    Textarea: {
      variants: {
        outline: (props) => ({
          bg: "surfaceStrong",
          borderColor: "controlBorder",
          borderRadius: "14px",
          _invalid: { borderColor: "red.500", boxShadow: "0 0 0 1px var(--chakra-colors-red-500)" },
          _hover: {
            borderColor: "focusRing",
          },
          _focusVisible: {
            borderColor: "focusRing",
            boxShadow: mode(
              "0 0 0 1px rgba(15,23,42,0.18)",
              "0 0 0 1px rgba(255,255,255,0.22)"
            )(props),
          },
        }),
      },
    },
    Progress: {
      baseStyle: (props) => ({
        track: {
          bg: mode("rgba(15,23,42,0.06)", "rgba(255,255,255,0.08)")(props),
          borderRadius: "999px",
        },
        filledTrack: isNeutralAccentScheme(props.colorScheme)
          ? {
              background: brandProgressGradient,
              borderRadius: "999px",
            }
          : {
              borderRadius: "999px",
            },
      }),
    },
    Badge: {
      variants: {
        subtle: (props) =>
          isNeutralAccentScheme(props.colorScheme)
            ? {
                bg: mode("rgba(15,23,42,0.06)", "rgba(255,255,255,0.10)")(props),
                color: mode("gray.700", "gray.100")(props),
                borderRadius: "999px",
                border: "1px solid",
                borderColor: mode("rgba(15,23,42,0.10)", "rgba(255,255,255,0.14)")(props),
              }
            : {},
        solid: (props) =>
          isNeutralAccentScheme(props.colorScheme)
            ? {
                bg: mode("#111827", "rgba(255,255,255,0.18)")(props),
                color: "white",
                borderRadius: "999px",
              }
            : {},
      },
    },
    Tag: {
      variants: {
        subtle: (props) =>
          isNeutralAccentScheme(props.colorScheme)
            ? {
                container: {
                  bg: mode("rgba(15,23,42,0.06)", "rgba(255,255,255,0.10)")(props),
                  color: mode("gray.700", "gray.100")(props),
                  borderRadius: "999px",
                  border: "1px solid",
                  borderColor: mode("rgba(15,23,42,0.10)", "rgba(255,255,255,0.14)")(props),
                },
              }
            : {},
        solid: (props) =>
          isNeutralAccentScheme(props.colorScheme)
            ? {
                container: {
                  bg: mode("#111827", "rgba(255,255,255,0.18)")(props),
                  color: "white",
                  borderRadius: "999px",
                },
              }
            : {},
      },
    },
    Tabs: {
      variants: {
        enclosed: (props) => ({
          tab: isNeutralAccentScheme(props.colorScheme)
            ? {
                borderRadius: "14px",
                border: "1px solid",
                borderColor: "transparent",
                _selected: {
                  bg: mode("rgba(15,23,42,0.08)", "rgba(255,255,255,0.12)")(props),
                  color: mode("gray.900", "white")(props),
                  borderColor: mode("rgba(15,23,42,0.10)", "rgba(255,255,255,0.14)")(props),
                },
              }
            : {},
          tablist: {
            gap: "8px",
            borderBottom: "none",
          },
        }),
      },
    },
  },
});

export default theme;
