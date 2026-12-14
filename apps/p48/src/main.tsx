import { DiamondDSTheme } from "@diamondlightsource/sci-react-ui";
import "@diamondlightsource/sci-react-ui/font-styles.css";
import { RouterProvider } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { StrictMode } from "react";

import { router } from "./router";

import { AppProviders } from "./AppProviders";

async function enableMocking() {
  if (import.meta.env.DEV) {
    const { worker } = await import("./mocks/browser");
    return worker.start();
  }
}

enableMocking().then(() =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AppProviders theme={DiamondDSTheme}>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  ),
);
