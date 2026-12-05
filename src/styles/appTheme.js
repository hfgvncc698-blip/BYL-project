import { useColorModeValue } from "@chakra-ui/react";

export function useAppTheme() {
  const pageBg = useColorModeValue("#F6F9FC", "#0B1120");
  const surfaceBg = useColorModeValue("#FFFFFF", "#111827");
  const surfaceBgStrong = useColorModeValue("#FFFFFF", "#111827");
  const surfaceSoft = useColorModeValue("#F3F6FA", "#1B2535");
  const surfaceGlow = useColorModeValue(
    [
      "radial-gradient(circle at 18% 26%, rgba(16,185,129,0.13), transparent 28%)",
      "radial-gradient(circle at 84% 18%, rgba(59,130,246,0.16), transparent 30%)",
      "radial-gradient(circle at 52% 105%, rgba(245,158,11,0.08), transparent 34%)",
      "linear-gradient(135deg, rgba(255,255,255,0.98), rgba(236,244,255,0.72))",
    ].join(", "),
    [
      "radial-gradient(circle at 18% 28%, rgba(16,185,129,0.18), transparent 28%)",
      "radial-gradient(circle at 84% 20%, rgba(59,130,246,0.19), transparent 32%)",
      "radial-gradient(circle at 54% 108%, rgba(245,158,11,0.10), transparent 35%)",
      "linear-gradient(135deg, rgba(15,23,42,0.96), rgba(14,28,48,0.76))",
    ].join(", ")
  );
  const borderColor = useColorModeValue("rgba(15,23,42,0.08)", "rgba(255,255,255,0.08)");
  const borderStrong = useColorModeValue("rgba(15,23,42,0.13)", "rgba(255,255,255,0.14)");
  const textColor = useColorModeValue("#111827", "white");
  const mutedText = useColorModeValue("#526176", "#B8C4D4");
  const subtleText = useColorModeValue("#526176", "#B8C4D4");
  const primary = "action";
  const primaryHover = "actionHover";
  const accentBlue = useColorModeValue("#1D4ED8", "#93C5FD");
  const accentGreen = useColorModeValue("#047857", "#6EE7B7");

  const cardProps = {
    bg: surfaceBgStrong,
    border: "1px solid",
    borderColor,
    borderRadius: "22px",
    position: "relative",
    overflow: "hidden",
    boxShadow: useColorModeValue("0 4px 20px rgba(15,23,42,0.045)", "0 4px 20px rgba(0,0,0,0.18)"),
    backdropFilter: "none",
  };

  const tileProps = {
    bg: surfaceSoft,
    border: "1px solid",
    borderColor,
    borderRadius: "20px",
    position: "relative",
    overflow: "hidden",
  };

  const primaryButtonProps = {
    bg: primary,
    color: "white",
    border: useColorModeValue("none", "1px solid"),
    borderColor: "actionBorder",
    borderRadius: "16px",
    _hover: { bg: primaryHover },
    _active: { bg: "actionPressed" },
  };

  const inputProps = {
    bg: surfaceSoft,
    borderColor: "controlBorder",
    borderRadius: "14px",
    color: textColor,
    _hover: { borderColor: accentBlue },
    _focusVisible: {
      borderColor: accentBlue,
      boxShadow: "0 0 0 1px rgba(59,130,246,0.35)",
    },
  };

  return {
    pageBg,
    surfaceBg,
    surfaceBgStrong,
    surfaceSoft,
    surfaceGlow,
    borderColor,
    borderStrong,
    textColor,
    mutedText,
    subtleText,
    primary,
    primaryHover,
    accentBlue,
    accentGreen,
    cardProps,
    tileProps,
    primaryButtonProps,
    inputProps,
  };
}
