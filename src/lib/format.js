import { money, rupees } from "@/lib/moneyUnit";

/**
 * Format number with Indian grouping: 10,00,000
 * Uses en-IN locale for proper lakh/crore comma placement.
 */
export function formatNumber(num) {
  if (num == null) return "0";
  return Number(num).toLocaleString("en-IN");
}

/** A total in rupees, in the unit picked at the top of the page. */
export function formatCurrency(num) {
  return money(num);
}

/** One customer's amount or an average: always full rupees. */
export function formatRupees(num) {
  return rupees(num);
}

/** A count, always in full: 2,83,673 (never "2.84 L", so pages can be compared). */
export function formatIndian(num) {
  if (num == null) return "0";
  return Number(num).toLocaleString("en-IN");
}

/** Same as formatCurrency (kept for its many callers). */
export function fmtCompact(num) {
  return money(num);
}

export function fmtDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export function fmtMonth(monthStr) {
  if (!monthStr) return "";
  const [y, m] = monthStr.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[parseInt(m) - 1]} ${y}`;
}

export function fmtPct(num) {
  if (num == null) return "0%";
  return `${Number(num).toFixed(1)}%`;
}
