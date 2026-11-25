/*
 * Options and preset math for the global FilterBar.
 *
 * All dates here are LOCAL dates, not UTC. toISOString() emits the UTC date,
 * which in IST (UTC+5:30) is the previous day between 00:00 and 05:30 — that
 * would make "Today" select the wrong day every morning.
 */

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/*
 * Each preset resolves to {dateFrom, dateTo} on the day it is clicked. The
 * resolver runs at click time, never at module load, so a tab left open
 * overnight still gets "today" right.
 */
export const PERIOD_PRESETS = [
  {
    key: "today",
    label: "Today",
    resolve: () => {
      const t = toDateStr(new Date());
      return { dateFrom: t, dateTo: t };
    },
  },
  {
    key: "yesterday",
    label: "Yesterday",
    resolve: () => {
      const y = toDateStr(addDays(new Date(), -1));
      return { dateFrom: y, dateTo: y };
    },
  },
  {
    key: "last7",
    label: "Last 7 Days",
    resolve: () => ({
      dateFrom: toDateStr(addDays(new Date(), -6)),
      dateTo: toDateStr(new Date()),
    }),
  },
  {
    key: "last30",
    label: "Last 30 Days",
    resolve: () => ({
      dateFrom: toDateStr(addDays(new Date(), -29)),
      dateTo: toDateStr(new Date()),
    }),
  },
  {
    key: "mtd",
    label: "MTD",
    resolve: () => {
      const n = new Date();
      return {
        dateFrom: toDateStr(new Date(n.getFullYear(), n.getMonth(), 1)),
        dateTo: toDateStr(n),
      };
    },
  },
  {
    key: "ytd",
    label: "Year to date",
    resolve: () => {
      const n = new Date();
      return {
        dateFrom: toDateStr(new Date(n.getFullYear(), 0, 1)),
        dateTo: toDateStr(n),
      };
    },
  },
  { key: "custom", label: "Custom", resolve: null },
];

/* Reverse lookup: given {dateFrom, dateTo}, is it any preset? Returns the
 * preset key, or "custom" if nothing matches. Used so the preset dropdown
 * shows "Custom" automatically when the user picks dates by hand. */
export function detectPreset(dateFrom, dateTo) {
  for (const p of PERIOD_PRESETS) {
    if (!p.resolve) continue;
    const r = p.resolve();
    if (r.dateFrom === dateFrom && r.dateTo === dateTo) return p.key;
  }
  return "custom";
}

export const DEFAULT_PERIOD_KEY = "last7";

/* The two brands the MIS portal tracks today. "all" is the UI default and
 * means "do not filter". Keep the values lower-case so the backend can match
 * directly against lender names without case folding. */
export const CHANNEL_OPTIONS = [
  { value: "all", label: "All channels" },
  { value: "web", label: "Web" },
  { value: "app", label: "App" },
];

export const LENDER_OPTIONS = [
  { value: "all", label: "All lenders" },
  { value: "fintree", label: "Fintree" },
  { value: "ruloans", label: "Ruloans" },
];
