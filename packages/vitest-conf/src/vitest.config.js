import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  resolve: {
    dedupe: [
      "react",
      "react-dom",
      "@emotion/react",
      "@mui/material",
      "react-router-dom",
      "@tanstack/react-query",
      "react-relay",
      "relay-runtime",
    ],
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: [resolve(__dirname, "vitest.setup.js")],
    include: ["**/*.test.{ts,tsx}"],
    css: false,
    reporters: ["verbose"],
    coverage: {
      reporter: ["lcov", "json-summary", "text"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.d.ts",
        "**/main.tsx",
        "**/index.ts",
        "**/types.ts",
        "**/mocks/**",
        "**/*.graphql.ts",
      ],
    },
  },
});
