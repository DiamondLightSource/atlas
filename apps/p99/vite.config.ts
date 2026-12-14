// apps/p99/vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import relay from "vite-plugin-relay";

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
  plugins: [react(), relay],
  define: {
    global: {},
  },
});
