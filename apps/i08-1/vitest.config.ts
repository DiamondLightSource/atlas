import { defineConfig, mergeConfig } from "vitest/config";
import baseConfig from "@atlas/vitest-conf/vitest.config";

export default mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      server: {
        deps: {
          // davidia's plotting library imports css, so let vite process it
          inline: ["@diamondlightsource/davidia", "@h5web/lib"],
        },
      },
    },
  }),
);
