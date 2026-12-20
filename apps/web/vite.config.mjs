import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// React plugin: Fast Refresh keeps component state on edits during development.
// Dev server: forwards /api to the local HTTPS backend started by scripts/dev-backend.ps1.
// The proxy settings apply to the dev server only.
const backend = process.env.VISION_BACKEND ?? "https://localhost:8443";
const cert = process.env.VISION_DEV_CERT;
const origin = "http://localhost:5173";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": {
        target: backend,
        ws: true,
        changeOrigin: true,
        // Verify the backend against the local development certificate.
        ...(cert && { ca: readFileSync(cert) }),
        configure(proxy) {
          // The backend accepts streams only from its own origin.
          proxy.on("proxyReqWs", (req, incoming) => {
            if (incoming.headers.origin === origin)
              req.setHeader("Origin", backend);
          });
        },
      },
    },
  },
});
