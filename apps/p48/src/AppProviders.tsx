import { ThemeProvider } from "@diamondlightsource/sci-react-ui";
import type { Theme } from "@mui/material";
import type { ReactNode } from "react";
import { InstrumentSessionProvider } from "@atlas/app-shell";
import { AuthContextProvider } from "@atlas/auth";
import { authProvider } from "./auth";
import { RunEventsProvider } from "@atlas/run-events";
import { createApi } from "@atlas/blueapi";
import { BlueapiProvider } from "../../../packages/blueapi-query/src/provider";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

type Props = {
  theme: Theme;
  children: ReactNode;
};

const blueapi = createApi("/api/blueapi", authProvider.login);
const queryClient = new QueryClient();
export function AppProviders({ theme, children }: Props) {
  return (
    <AuthContextProvider provider={authProvider}>
      <ThemeProvider theme={theme}>
        <InstrumentSessionProvider
          sessionsList={[
            "cm44196-1",
            "cm44196-2",
            "cm44196-3",
            "cm44196-4",
            "cm44196-5",
          ]}
        >
          <BlueapiProvider api={blueapi}>
            <QueryClientProvider client={queryClient}>
              <RunEventsProvider
                instrument="p48"
                instrumentSession={"cm44196-5"}
              >
                {children}
              </RunEventsProvider>
            </QueryClientProvider>
          </BlueapiProvider>
        </InstrumentSessionProvider>
      </ThemeProvider>
    </AuthContextProvider>
  );
}
