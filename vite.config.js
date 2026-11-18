import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Vendor groups that change rarely get their own long-cached chunks, so a
// deploy that only touches app code doesn't invalidate ~600 kB of libraries.
const VENDOR_CHUNKS = {
  react: ["react", "react-dom", "react-router", "react-router-dom", "scheduler"],
  query: ["@tanstack/query-core", "@tanstack/react-query", "axios"],
  charts: ["recharts", "d3-", "victory-vendor", "decimal.js-light", "es-toolkit", "immer", "redux", "reselect", "@reduxjs/toolkit"],
};

function vendorChunk(id) {
  if (!id.includes("node_modules")) return undefined;
  const pkg = id.split("node_modules/").pop();
  for (const [chunk, prefixes] of Object.entries(VENDOR_CHUNKS)) {
    if (prefixes.some((p) => pkg.startsWith(p.endsWith("-") ? p : `${p}/`))) return chunk;
  }
  return undefined;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_API_PROXY_TARGET || "http://localhost:8010";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      proxy: { "/api": apiTarget },
    },
    build: {
      rollupOptions: {
        output: { manualChunks: vendorChunk },
      },
    },
    test: {
      environment: "node",
      include: ["src/**/*.test.{js,jsx}"],
    },
  };
});
