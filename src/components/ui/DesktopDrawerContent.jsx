import React from "react";
import { DrawerContent, useMediaQuery } from "@chakra-ui/react";

// Keep Chakra's portal, focus management and placement. Change only the slide.
export default function DesktopDrawerContent(props) {
  const [desktop, reduced] = useMediaQuery(
    ["(hover: hover) and (pointer: fine)", "(prefers-reduced-motion: reduce)"],
    { ssr: false }
  );
  const motionProps = reduced ? { initial: false, animate: { x: 0 }, exit: { x: 0 } }
    : desktop ? {
      variants: {
        enter: { x: 0, transition: { duration: 0.32, ease: [0.22, 0.61, 0.36, 1] } },
        exit: ({ direction }) => ({
          x: direction === "left" ? "-100%" : "100%",
          transition: { duration: 0.22, ease: "easeIn" },
        }),
      },
    } : undefined;
  return <DrawerContent motionProps={motionProps} {...props} />;
}
