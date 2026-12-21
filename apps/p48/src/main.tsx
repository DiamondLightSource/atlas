import { DiamondDSTheme } from "@diamondlightsource/sci-react-ui";
import "@diamondlightsource/sci-react-ui/font-styles.css";
import { RouterProvider } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import { QueryClient } from "@tanstack/react-query";

import { router } from "./router";
import { authProvider } from "./auth";
import { AppProviders } from "./AppProviders";

async function enableMocking() {
  if (import.meta.env.DEV) {
    const { worker } = await import("./mocks/browser");
    // Only tiled is mocked; the console's requests go through to the beamline
    return worker.start();
  }
}

const queryClient = new QueryClient();

enableMocking().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AppProviders
        authProvider={authProvider}
        queryClient={queryClient}
        theme={DiamondDSTheme}
      >
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  );
});
