/*
 * Collections MIS helpers: dates (ISO strings, IST), Indian-grouped numbers,
 * ₹ Lakhs, % unpaid and the recovery colour bands. Pure functions, no React.
 * Ported from the collections portal (mis_portal/static/collections.html).
 */

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const pad = (n) => String(n).padStart(2, "0");
export const isoOf = (d) => d.toISOString().slice(0, 10);
export const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return isoOf(d); };
/** First day of the month of `s`. */
export const ms = (s) => `${s.slice(0, 7)}-01`;
/** Last day of the month of `s`. */
export const me = (s) => { const d = new Date(`${ms(s)}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return isoOf(d); };
export const addMonths = (s, n) => { const d = new Date(`${ms(s)}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return isoOf(d); };
export const minD = (a, b) => (a < b ? a : b);
export const fmtM = (s) => `${MONTHS[+s.slice(5, 7) - 1]}-${s.slice(2, 4)}`;
export const fmtD = (s) => `${s.slice(8, 10)}-${MONTHS[+s.slice(5, 7) - 1]}`;
export const fmtDY = (s) => `${+s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
/** Today's date in India (the business day), whatever the browser's time zone. */
export const todayIST = (now = Date.now()) => isoOf(new Date(now + 5.5 * 3600e3));

export const ok = (v) => v !== null && v !== undefined && Number.isFinite(v);
/** Rupees -> lakhs, 2 decimals, Indian grouping ("1,234.56"). */
export const L = (v) => (ok(v) ? (v / 1e5).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—");
export const ML = (v) => (ok(v) ? `₹ ${L(v)} L` : "—");
export const N = (v) => (ok(v) ? Math.round(v).toLocaleString("en-IN") : "—");
export const P = (v) => (ok(v) ? `${v.toFixed(2)}%` : "—");
/** Change in percentage points: ▲ / ▼ arrow, no sign. */
export const PP = (v) => (!ok(v) ? "—" : Math.abs(v) < 0.005 ? "0.00%" : `${v > 0 ? "▲" : "▼"} ${Math.abs(v).toFixed(2)}%`);
/** Change with an arrow, formatted by `f`. */
export const ARW = (v, f) => (!ok(v) ? "—" : v === 0 ? f(0) : `${v > 0 ? "▲" : "▼"} ${f(Math.abs(v))}`);

export const FIELDS = ["count", "amt", "fullPaid", "partial", "partialAmt", "paidAmt", "recvCount", "recvAmt"];
export const blank = (key) => { const o = { key }; for (const f of FIELDS) o[f] = 0; return o; };
export const sum = (rows, key = "Total") => (rows || []).reduce((o, r) => {
  if (r) for (const f of FIELDS) o[f] += r[f] || 0;
  return o;
}, blank(key));
/** % unpaid of the EMI amount (null when nothing is due). */
export const pct = (r) => (r && r.amt ? (100 * r.recvAmt) / r.amt : null);

/** Recovery colour band of a % unpaid: <5 dark green, 5–10 light green, 10–15 yellow, ≥15 red. */
export const band = (v) => (!ok(v) ? "na" : v < 5 ? "g1" : v < 10 ? "g2" : v < 15 ? "g3" : "g4");

/** Tone of a change where DOWN is good (unpaid %, unpaid amount). */
export const downGood = (v, eps = 0.004) => (!ok(v) ? "" : v < -eps ? "good" : v > eps ? "bad" : "");

export const LENDERS = ["ruloans", "fintree"];
export const LNAME = { all: "All lenders", ruloans: "Ruloans", fintree: "Fintree" };
