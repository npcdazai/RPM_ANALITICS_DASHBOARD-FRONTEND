/*
 * Development-only API diagnostics on the single axios client.
 *
 * Always on in `vite dev` (never in production builds):
 *   window.__qmApi  ->  { total, failed, cancelled, duplicates, byEndpoint, reset() }
 *   counters to measure request volume and spot duplicate in-flight calls.
 *
 * Opt-in console log, one line per request:
 *   localStorage.setItem("qm.debugApi", "1")    (then reload)
 *   -> "[api] GET /intel/daily 200 412 ms"
 *
 * Privacy: logs and counters hold the METHOD and PATH only. Query values,
 * request/response bodies and headers (bearer token) are never recorded; the
 * path is cut at "?" and digit runs in ids are kept (they are not personal data).
 */
const DUP_WINDOW = new Map(); // in-flight key -> count

function pathOf(config) {
  return String(config.url || "").split("?")[0];
}

function inflightKey(config) {
  // Duplicate = same method + path + same params, already in flight.
  const params = config.params ? JSON.stringify(Object.entries(config.params).sort()) : "";
  return `${(config.method || "get").toUpperCase()} ${pathOf(config)} ${params}`;
}

function verbose() {
  try {
    return globalThis.localStorage?.getItem("qm.debugApi") === "1";
  } catch {
    return false;
  }
}

export function createStats() {
  const stats = {
    total: 0,
    failed: 0,
    cancelled: 0,
    duplicates: 0,
    byEndpoint: {},
    reset() {
      Object.assign(stats, { total: 0, failed: 0, cancelled: 0, duplicates: 0, byEndpoint: {} });
    },
  };
  return stats;
}

export function installDiagnostics(api, stats = createStats(), log = console) {
  globalThis.__qmApi = stats;

  api.interceptors.request.use((config) => {
    const key = inflightKey(config);
    const inflight = DUP_WINDOW.get(key) || 0;
    if (inflight > 0) {
      stats.duplicates += 1;
      if (verbose()) log.warn(`[api] duplicate in flight: ${key.split(" ").slice(0, 2).join(" ")}`);
    }
    DUP_WINDOW.set(key, inflight + 1);
    config.__qm = { key, start: performance.now() };
    stats.total += 1;
    const ep = `${(config.method || "get").toUpperCase()} ${pathOf(config)}`;
    stats.byEndpoint[ep] = (stats.byEndpoint[ep] || 0) + 1;
    return config;
  });

  const done = (config, status, outcome) => {
    const meta = config?.__qm;
    if (!meta) return;
    const left = (DUP_WINDOW.get(meta.key) || 1) - 1;
    if (left > 0) DUP_WINDOW.set(meta.key, left);
    else DUP_WINDOW.delete(meta.key);
    if (verbose()) {
      const ms = Math.round(performance.now() - meta.start);
      log.info(`[api] ${(config.method || "get").toUpperCase()} ${pathOf(config)} ${status ?? outcome} ${ms} ms`);
    }
  };

  api.interceptors.response.use(
    (res) => {
      done(res.config, res.status, "ok");
      return res;
    },
    (err) => {
      if (err?.code === "ERR_CANCELED") stats.cancelled += 1;
      else stats.failed += 1;
      done(err?.config, err?.response?.status, err?.code === "ERR_CANCELED" ? "cancelled" : err?.code || "network");
      return Promise.reject(err);
    },
  );
  return stats;
}
