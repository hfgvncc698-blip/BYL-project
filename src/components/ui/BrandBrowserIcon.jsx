import { useEffect } from "react";
import { useColorMode } from "@chakra-ui/react";

/** Keep the tab icon aligned with the application's theme, including overrides. */
export default function BrandBrowserIcon() {
  const { colorMode } = useColorMode();
  useEffect(() => {
    const icon = document.getElementById("byl-favicon");
    if (icon) icon.href = `${colorMode === "dark" ? "/favicon-night.png" : "/favicon.png"}?v=mono-20261202`;
    const theme = document.querySelector('meta[name="theme-color"]');
    if (theme) theme.content = colorMode === "dark" ? "#000000" : "#ffffff";
  }, [colorMode]);
  return null;
}
