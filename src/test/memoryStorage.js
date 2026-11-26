/** In-memory localStorage for tests (vitest runs with environment "node"). */
export function installMemoryStorage() {
  if (globalThis.localStorage) return globalThis.localStorage;
  const m = new Map();
  globalThis.localStorage = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
  return globalThis.localStorage;
}
