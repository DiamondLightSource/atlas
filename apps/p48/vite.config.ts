import { defineConfig } from "vite";

const target = "https://p48-pollux-proto-jeg.diamond.ac.uk";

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
  server: {
    proxy: {
      // A local tiled, used with VITE_USE_LOCAL=true
      "/api/data": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/data/, "/api/v1"),
      },
      "/api/scripting": {
        target,
        ws: true,
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\/scripting/, ""),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) =>
            proxyReq.setHeader("origin", target),
          );
          proxy.on("proxyReqWs", (proxyReq) =>
            proxyReq.setHeader("origin", target),
          );
        },
      },
    },
  },
});
