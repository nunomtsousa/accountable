import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The ports come from the same environment variables the API reads, so the proxy follows them.
const apiPort = process.env.API_PORT ?? "8000";
const webPort = Number(process.env.WEB_PORT ?? "5173");

export default defineConfig({
  // The end-to-end run gives its server a cache of its own, so it never shares one with `npm run dev`.
  cacheDir: process.env.ACCOUNTABLE_VITE_CACHE_DIR || undefined,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    host: "127.0.0.1",
    port: webPort,
    strictPort: true,
    proxy: { "/api": `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // A leftover `.only` would quietly skip the rest of the suite.
    allowOnly: false,
  },
});
