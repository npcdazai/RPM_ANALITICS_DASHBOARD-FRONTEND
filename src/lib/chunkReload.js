/*
 * A tab opened before a deploy still runs the old build: navigating to a page
 * makes it request that build's page chunk (FunnelPage-<oldhash>.js), which
 * may be gone. Reload once to pick up the new build. A sessionStorage stamp
 * stops a reload loop when the chunk is missing for another reason; the page
 * then shows its normal error (02-Dec-2026).
 */
const KEY = "qm-chunk-reload-at";
const WINDOW_MS = 60_000;

const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i;

export function isChunkLoadError(error) {
  return CHUNK_ERROR.test(String(error?.message ?? error ?? ""));
}

/** Reload the page unless we already did so in the last minute. Returns true if reloading. */
export function reloadForNewBuild(storage = globalThis.sessionStorage, reload = () => globalThis.location.reload(), now = Date.now()) {
  let last = 0;
  try {
    last = Number(storage?.getItem(KEY) || 0);
  } catch {
    /* storage blocked: still reload once */
  }
  if (last && now - last < WINDOW_MS) return false;   // no stamp yet: always reload once
  try {
    storage?.setItem(KEY, String(now));
  } catch {
    /* ignore */
  }
  reload();
  return true;
}
