import { defineConfig, mergeConfig } from "vitest/config";
import baseConfig from "@atlas/vitest-conf/vitest.config";

export default mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      server: {
        deps: {
          // css import
          inline: ["@diamondlightsource/davidia", "@h5web/lib"],
        },
      },
    },
  }),
);
