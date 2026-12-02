import { ShieldAlert, UserX, Building2, HelpCircle, XCircle, IndianRupee, Clock, RefreshCcw } from "lucide-react";
import { fmtPct, fmtMonth } from "@/lib/format";

// Constants and helpers shared by the Rejection Analysis overview and its reason deep-dive.
/*
 * Rejection Analysis — who rejects, why, where in the journey, how fast, and
 * what it costs. Data: GET /rejections/analysis (analytics.journey_facts), the
 * same categories and reason grouping as the Lending Intelligence funnel.
 *
 * Colours: one fixed hue per rejecting entity, never by rank (validated with
 * the dataviz palette checks: lightness band, CVD separation on all pairs,
 * ≥3:1 contrast). "Unattributed" is a neutral grey, like "Other".
 */
export const CATS = [
  { key: "internal", label: "Internal (system checks)", short: "System checks", color: "#2F8EE0", icon: ShieldAlert,
    help: "Automatic checks: PAN, age, email, pincode, service errors" },
  { key: "manual", label: "Manual (credit team)", short: "Credit team", color: "#EC6206", icon: UserX,
    help: "Rejected by the credit team at the credit queue" },
  { key: "lender", label: "Lender", short: "Lender", color: "#1A5FA0", icon: Building2,
    help: "Declined by the lender (Fintree, Ruloans …)" },
  { key: "unattributed", label: "Unattributed", short: "Unattributed", color: "#9CA3AF", icon: HelpCircle,
    help: "Marked rejected, but no rejecting entity was recorded" },
];
export const CAT = Object.fromEntries(CATS.map((c) => [c.key, c]));
export const OVERALL_COLOR = "#374151";
// Credit-score / bureau rule rejections (a cross-cut, mostly inside "System checks").
// Validated with the four category hues; it sits in the CVD 6–8 band against the
// Lender blue, so wherever both appear as lines the credit line is also dashed.
export const CREDIT_COLOR = "#C2417A";
export const HEAT_RGB = "236, 98, 6"; // the Manual orange, as a one-hue sequential ramp (opacity = magnitude)

// KPI cards that open a deep-dive (RejectionDrill). `focus` picks what the
// deep-dive ranks and charts: count, AF ₹ at stake, or time to rejection;
// `subset` narrows the rejections (GET /rejections/drill?subset=…).
export const KPI_VIEWS = {
  total: { label: "Total rejected", focus: "count", subset: null, icon: XCircle,
    blurb: "Every rejection in the range: who rejected, why, where and how fast." },
  af: { label: "AF paid, then rejected", focus: "af", subset: "af_paid", icon: IndianRupee,
    blurb: "Rejections where the customer had already paid the assessment fee — the refund / complaint exposure, in ₹." },
  ttr: { label: "Time to rejection", focus: "ttr", subset: null, icon: Clock,
    blurb: "How long customers wait for a rejection, and which reasons and steps are slowest." },
  recovered: { label: "Rejected, later got a loan", focus: "count", subset: "recovered", icon: RefreshCcw,
    blurb: "Rejected customers who came back and were disbursed on a later journey." },
};

// ── helpers ──────────────────────────────────────────────────────────────────
export const ACRONYMS = { pan: "PAN", kyc: "KYC", ekyc: "eKYC", ckyc: "CKYC", enach: "eNACH", nach: "NACH", af: "AF", otp: "OTP", pdq: "PDQ" };
export const humanize = (s) =>
  !s ? "Unknown"
    : s.replace(/_/g, " ").split(" ")
        .map((w) => ACRONYMS[w.toLowerCase()] || (w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
        .join(" ");

export const fmtHours = (h) => {
  if (h == null) return "—";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${h.toFixed(h < 10 ? 1 : 0)} h`;
  return `${(h / 24).toFixed(1)} days`;
};
export const fmtPeriod = (p, grain) => {
  if (!p) return "";
  if (grain === "month") return fmtMonth(p);
  if (grain === "week") return `Wk ${fmtPeriod(p, "day")}`;
  const [, m, d] = p.split("-");
  return `${Number(d)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m) - 1]}`;
};
export const pctOr = (v) => (v == null ? "—" : fmtPct(v));

// IST-safe local-date strings (toISOString() would give the UTC date).
export const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return toDateStr(d); };
export const todayStr = toDateStr(new Date());
export const DATE_PRESETS = [
  { label: "Last 7 Days", range: () => [daysAgo(6), todayStr] },
  { label: "Last 30 Days", range: () => [daysAgo(29), todayStr] },
  { label: "MTD", range: () => { const d = new Date(); return [toDateStr(new Date(d.getFullYear(), d.getMonth(), 1)), todayStr]; } },
  { label: "Last Month", range: () => {
      const d = new Date();
      return [toDateStr(new Date(d.getFullYear(), d.getMonth() - 1, 1)), toDateStr(new Date(d.getFullYear(), d.getMonth(), 0))];
    } },
  { label: "Last 90 Days", range: () => [daysAgo(89), todayStr] },
  { label: "All Time", range: () => ["", ""] },
];

export function downloadCsv(filename, columns, rows) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [columns.map((c) => esc(c.label)).join(","),
    ...rows.map((r) => columns.map((c) => esc(c.csv ? c.csv(r) : r[c.key])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

export const selectCls = "text-sm font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl px-3 py-2.5 shadow-sm outline-none focus:border-primary-400 max-w-56";
