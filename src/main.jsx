// src/main.jsx
import React from "react";
import { MotionConfig } from "framer-motion";
import ReactDOM from "react-dom/client";
import { ChakraProvider, ColorModeScript } from "@chakra-ui/react";
import { BrowserRouter } from "react-router-dom";
import BrandBrowserIcon from "./components/ui/BrandBrowserIcon.jsx";
import App from "./App.jsx";
import PullToRefresh from "./components/ui/PullToRefresh.jsx";
import AppResume from "./components/ui/AppResume.jsx";
import theme from "./theme.js";
import AppErrorBoundary from "./components/ui/AppErrorBoundary.jsx";
import { publicIndexTarget } from "./seo/seoConfig.js";

// Resolve static aliases before the router's catch-all sends them to home.
const publicTarget = publicIndexTarget(window.location);
if (publicTarget) window.history.replaceState(window.history.state, "", publicTarget);

const app = (
  <>
    {/* IMPORTANT: place ce script pour hydrater le mode dès le 1er paint */}
    <ColorModeScript initialColorMode={theme.config.initialColorMode} />
    <ChakraProvider
      theme={theme}
      toastOptions={{
        defaultOptions: {
          position: "bottom",
          duration: 3200,
          isClosable: true,
          variant: "toast",
          containerStyle: {
            maxWidth: "min(92vw, 420px)",
            marginBottom: "1rem",
          },
        },
        toastSpacing: "0.75rem",
      }}
    >
      <BrandBrowserIcon />
      <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppResume />
        <PullToRefresh />
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </BrowserRouter>
      </MotionConfig>
    </ChakraProvider>
  </>
);

// StrictMode relance volontairement les effects en développement. Sur cette
// application orientée Firestore cela doublait les lectures de chaque page et
// rendait localhost nettement plus lent que la production. Il reste activable
// explicitement pour les sessions de diagnostic.
const rootTree =
  import.meta.env.DEV && import.meta.env.VITE_REACT_STRICT_MODE === "true"
    ? <React.StrictMode>{app}</React.StrictMode>
    : app;

ReactDOM.createRoot(document.getElementById("root")).render(rootTree);
