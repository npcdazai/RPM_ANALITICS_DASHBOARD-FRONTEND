/*
 * Sticky filters — the filter bar's memory for the life of a browser tab.
 *
 * WHY THIS EXISTS
 * Every filter surface in the app (useGlobalFilters, useIntelFilters,
 * useKpiFilters, and the ad-hoc date pickers on the metrics pages) used to
 * start from its own hard-coded default. Walking from Disbursements to Fees
 * silently reset the range to "today", so a user comparing two pages over the
 * same window had to re-pick the dates on every hop.
 *
 * WHAT STICKS, AND HOW FAR
 *   - The DATE RANGE is shared by every page. It is the one filter whose
 *     meaning is identical everywhere, so it travels across page families.
 *   - Every OTHER filter is remembered per family (`global`, `intel`, `kpi`).
 *     They are deliberately NOT shared: `channel` means "web | app" to
 *     useGlobalFilters but an arbitrary partner name from /meta to
 *     useIntelFilters, and useIntelFilters forwards unknown query params
 *     straight to the API as page params. Leaking one family's value into
 *     another would send nonsense upstream.
 *
 * STORAGE
 * sessionStorage, so a selection lasts as long as the tab and a fresh tab
 * starts on today's default. That is the deliberate choice over localStorage:
 * a remembered date range that outlives the browser is how somebody opens the
 * dashboard next week and reads last month's numbers as if they were current.
 *
 * The URL still wins over anything stored here (see useStickyFilterParams), so
 * a shared/bookmarked link keeps showing exactly what its author saw.
 */

const STORE_KEY = "qm.stickyFilters.v1";

/* sessionStorage throws in Safari private mode and does not exist under the
 * node test environment, so every access goes through this shim. A failure to
 * persist must never take a page down — it just makes filters non-sticky. */
function storage() {
  try {
    if (typeof globalThis.sessionStorage === "undefined") return null;
    return globalThis.sessionStorage;
  } catch {
    return null;
  }
}

function readAll() {
  const s = storage();
  if (!s) return {};
  try {
    const raw = s.getItem(STORE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(next) {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    /* quota / private mode — filters simply stop being sticky */
  }
}

/* ── canonical preset vocabulary ──────────────────────────────────────────
 * Each family spells its presets differently ("7" / "7d" / "last7"). The
 * store speaks only these canonical keys so a range picked on an intel page
 * arrives on a KPI page as a PRESET, not as frozen literal dates. That
 * distinction matters: a preset re-resolves against the current date, so a
 * tab left open overnight still means "the last 7 days ending today".
 */
export const CANON = {
  TODAY: "today",
  YESTERDAY: "yesterday",
  LAST7: "last7",
  LAST30: "last30",
  LAST90: "last90",
  MTD: "mtd",
  YTD: "ytd",
  ALL: "all",
  CUSTOM: "custom",
};

/** family preset key -> canonical key. */
export const PRESET_TO_CANON = {
  global: {
    today: CANON.TODAY, yesterday: CANON.YESTERDAY, last7: CANON.LAST7,
    last30: CANON.LAST30, mtd: CANON.MTD, ytd: CANON.YTD, custom: CANON.CUSTOM,
  },
  intel: {
    today: CANON.TODAY, yday: CANON.YESTERDAY, 7: CANON.LAST7,
    30: CANON.LAST30, mtd: CANON.MTD, all: CANON.ALL, custom: CANON.CUSTOM,
  },
  kpi: {
    "7d": CANON.LAST7, "30d": CANON.LAST30, "90d": CANON.LAST90,
    ytd: CANON.YTD, custom: CANON.CUSTOM,
  },
};

/** canonical key -> family preset key (inverse of the above). */
export const CANON_TO_PRESET = Object.fromEntries(
  Object.entries(PRESET_TO_CANON).map(([family, map]) => [
    family,
    Object.fromEntries(Object.entries(map).map(([own, canon]) => [canon, own])),
  ]),
);

/** Canonical key for a family's own preset key, or "custom" if unmapped. */
export function toCanonPreset(family, presetKey) {
  return PRESET_TO_CANON[family]?.[presetKey] ?? CANON.CUSTOM;
}

/**
 * The family's own preset key for a canonical one, or null when that family
 * has no equivalent (e.g. "last90" on intel, which offers no 90-day button).
 * A null answer is the caller's signal to fall back to literal from/to dates.
 */
export function fromCanonPreset(family, canonKey) {
  if (!canonKey || canonKey === CANON.CUSTOM) return null;
  return CANON_TO_PRESET[family]?.[canonKey] ?? null;
}

/* ── the shared date range ────────────────────────────────────────────────── */

const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * The remembered range, or null if nothing is stored yet / it is unusable.
 * Shape: { preset: <canonical key>, from: "YYYY-MM-DD", to: "YYYY-MM-DD" }
 */
export function readDateRange() {
  const { date } = readAll();
  if (!date || typeof date !== "object") return null;
  const { preset, from, to } = date;
  // A custom range is only meaningful with both ends; a preset carries its
  // own dates for families that cannot resolve it.
  if (!isDate(from) || !isDate(to)) return null;
  if (from > to) return null;
  return { preset: preset || CANON.CUSTOM, from, to };
}

export function writeDateRange({ preset, from, to }) {
  if (!isDate(from) || !isDate(to) || from > to) return;
  const all = readAll();
  const next = { preset: preset || CANON.CUSTOM, from, to };
  const prev = all.date;
  // Avoid a pointless write (and the storage event it fires) when nothing moved.
  if (prev && prev.preset === next.preset && prev.from === next.from && prev.to === next.to) return;
  writeAll({ ...all, date: next });
}

/* ── per-family filters (everything that is not the date range) ───────────── */

/** Remembered non-date filters for one family, as a plain object. */
export function readFamily(family) {
  const all = readAll();
  const v = all.families?.[family];
  return v && typeof v === "object" ? v : {};
}

/**
 * Merge `patch` into a family's remembered filters. A key set to "", null or
 * undefined is forgotten rather than stored, so "All channels" does not come
 * back as a stored value that outranks a page's own default.
 */
export function writeFamily(family, patch) {
  const all = readAll();
  const families = { ...(all.families || {}) };
  const next = { ...(families[family] || {}) };
  let changed = false;
  for (const [k, v] of Object.entries(patch || {})) {
    if (v === undefined || v === null || v === "") {
      if (k in next) { delete next[k]; changed = true; }
    } else if (next[k] !== String(v)) {
      next[k] = String(v);
      changed = true;
    }
  }
  if (!changed) return;
  families[family] = next;
  writeAll({ ...all, families });
}

/** Forget everything. Used by the filter bars' "Reset" and on logout. */
export function clearStickyFilters() {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}

/* Exposed for tests, which run under node with no sessionStorage. */
export const __internals = { STORE_KEY, readAll, writeAll };
