import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Vendor groups that change rarely get their own long-cached chunks, so a
// deploy that only touches app code doesn't invalidate ~600 kB of libraries.
const VENDOR_CHUNKS = {
  react: ["react", "react-dom", "react-router", "react-router-dom", "scheduler"],
  query: ["@tanstack/query-core", "@tanstack/react-query", "axios"],
  // The app's own store (auth) needs Redux at startup. Kept OUT of "charts"
  // (24-Dec-2026): while Redux sat in that chunk, the entry imported it and
  // the browser had to download all 410 kB of recharts before first paint.
  redux: ["redux", "@reduxjs/toolkit", "react-redux", "immer", "reselect", "use-sync-external-store"],
  charts: ["recharts", "d3-", "victory-vendor", "decimal.js-light", "es-toolkit"],
};

function vendorChunk(id) {
  if (!id.includes("node_modules")) return undefined;
  const pkg = id.split("node_modules/").pop();
  for (const [chunk, prefixes] of Object.entries(VENDOR_CHUNKS)) {
    if (prefixes.some((p) => pkg.startsWith(p.endsWith("-") ? p : `${p}/`))) return chunk;
  }
  return undefined;
}

// Dev-proxy error handling. Vite's built-in handler prints the full request URL,
// which for the SSE stream (/api/events?access_token=…) leaks the session JWT
// into the terminal, and it prints a stack trace for routine cases such as the
// backend restarting (ECONNRESET) or not being started yet (ECONNREFUSED).
// This replaces it: one short line, path only (no query string), and each kind
// of error is logged at most once every 10 s.
const lastLogged = new Map();

function proxyErrorHandler(target) {
  return (err, req, res) => {
    const path = (req?.url || "").split("?")[0];
    const code = err?.code || err?.name || "error";
    const isStream = path.startsWith("/api/events");
    const key = `${code}:${isStream}`;
    const now = Date.now();
    if (now - (lastLogged.get(key) || 0) > 10_000) {
      lastLogged.set(key, now);
      let msg;
      if (code === "ECONNREFUSED") msg = `API not reachable at ${target} — is the backend running? (${path})`;
      else if (code === "ECONNRESET" && isStream) msg = "live-update stream closed by the backend (restart?) — the browser reconnects automatically";
      else msg = `${code} on ${req?.method || ""} ${path}`;
      console.warn(`[api proxy] ${msg}`);
    }
    // HTTP response: answer 502 if nothing was sent yet; WebSocket: close the socket.
    if (res && typeof res.writeHead === "function") {
      if (!res.headersSent && !res.writableEnded) res.writeHead(502, { "Content-Type": "text/plain" }).end("API unavailable");
      else if (!res.writableEnded) res.end();
    } else if (res && typeof res.destroy === "function") {
      res.destroy();
    }
  };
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
      proxy: {
        "/api": {
          target: apiTarget,
          changeOrigin: true,
          configure(proxy) {
            // Vite registers its own (URL-printing) error listener right after
            // this hook; route every 'error' event to ours instead.
            const onError = proxyErrorHandler(apiTarget);
            const emit = proxy.emit.bind(proxy);
            proxy.emit = (event, ...args) => {
              if (event === "error") {
                onError(...args);
                return true;
              }
              return emit(event, ...args);
            };
          },
        },
      },
    },
    build: {
      rollupOptions: {
        output: { manualChunks: vendorChunk },
      },
    },
    test: {
      environment: "node",
      include: ["src/**/*.test.{js,jsx}"],
      /*
       * 15-Dec-2026: the default pools ("threads" / "forks") collect every
       * file and run none of it on this toolchain -- each suite dies in
       * describe() with "Cannot read properties of undefined (reading
       * 'config')", i.e. the worker state vitest's module loader should
       * have installed is missing. Node 26 deprecates module.register(),
       * which is how those pools inject it; the vm pools do not rely on it
       * and run the suite correctly (25 files, 164 tests).
       *
       * The suite had been silently reporting "no tests" -- a green-looking
       * zero -- so no frontend change was covered. Revisit when the
       * toolchain moves: if "threads" runs the suite again, drop this.
       */
      pool: "vmThreads",
    },
  };
});
