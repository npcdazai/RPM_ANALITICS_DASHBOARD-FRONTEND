/**
 * Format number with Indian grouping: 10,00,000
 * Uses en-IN locale for proper lakh/crore comma placement.
 */
export function formatNumber(num) {
  if (num == null) return "0";
  return Number(num).toLocaleString("en-IN");
}

/**
 * Format as Indian Rupees with proper grouping: ₹10,00,000
 */
export function formatCurrency(num) {
  if (num == null) return "\u20B90";
  return "\u20B9" + Number(num).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

/**
 * Compact format for large numbers: 1.5L, 2.3Cr
 * Used on cards and chart labels where space is limited.
 */
export function formatIndian(num) {
  if (num == null) return "0";
  num = Number(num);
  if (Math.abs(num) >= 1e7) return `${(num / 1e7).toFixed(2)} Cr`;
  if (Math.abs(num) >= 1e5) return `${(num / 1e5).toFixed(2)} L`;
  return num.toLocaleString("en-IN");
}

/**
 * Compact currency for cards/labels: ₹1.5L, ₹2.3Cr
 */
export function fmtCompact(num) {
  if (num == null) return "\u20B90";
  num = Number(num);
  if (Math.abs(num) >= 1e7) return `\u20B9${(num / 1e7).toFixed(2)} Cr`;
  if (Math.abs(num) >= 1e5) return `\u20B9${(num / 1e5).toFixed(2)} L`;
  return `\u20B9${num.toLocaleString("en-IN")}`;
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
