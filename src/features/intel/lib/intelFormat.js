/**
 * Indian numbering formatter: 10,00,000.
 * Supports decimal digits parameter (default 0).
 */
export function ind(n, d = 0) {
  if (n == null || (typeof n === "number" && isNaN(n)) || n === "") return "—";
  const num = Number(n);
  if (isNaN(num)) return "—";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

/**
 * Format codes (fmt on KPIs and columns). Port of the portal's fmt() exactly.
 */
export function fmt(v, f, row = null) {
  if (v == null || v === "" || (typeof v === "number" && isNaN(v))) {
    return "—";
  }

  // Handle auto format: use row's own fmt, falling back to 'int'
  if (f === "auto") {
    const targetFmt = row?.fmt || "int";
    return fmt(v, targetFmt, row);
  }

  if (f === "text" || f === "date") {
    return String(v);
  }

  if (typeof v === "string" && !f) {
    return v;
  }

  const num = typeof v === "number" ? v : Number(v);
  if (isNaN(num)) {
    return String(v);
  }

  if (f === "inr") {
    return (num < 0 ? "−₹" : "₹") + ind(Math.abs(num), 0);
  }
  if (f === "inr2") {
    return (num < 0 ? "−₹" : "₹") + ind(Math.abs(num), 2);
  }
  if (f === "pct") {
    return ind(num, 1) + "%";
  }
  if (f === "pp") {
    return (num > 0 ? "+" : "") + ind(num, 1) + " pp";
  }
  if (f === "days") {
    return ind(num, 1) + " d";
  }
  if (f === "x") {
    return ind(num, 2) + "×";
  }
  if (f === "int") {
    return ind(num, 0);
  }

  return ind(num, Math.abs(num) < 100 && num % 1 !== 0 ? 1 : 0);
}

export const STATUS_LABELS = {
  met: "Target met",
  short: "Short",
  running: "Today (running)",
  upcoming: "Upcoming",
};

export function formatStatus(v) {
  return STATUS_LABELS[v] || (v ? String(v) : "—");
}

export function stdForCol(standards, key) {
  if (!standards || !Array.isArray(standards) || !key) return null;
  return standards.find((x) => x && x.value != null && Array.isArray(x.cols) && x.cols.includes(key)) || null;
}

export function stdForLabel(standards, label) {
  if (!standards || !Array.isArray(standards) || !label) return null;
  const l = String(label).toLowerCase();
  return standards.find((x) => x && x.value != null && Array.isArray(x.kpis) && x.kpis.some((w) => l.includes(String(w).toLowerCase()))) || null;
}

export function stdClass(standard, v) {
  if (!standard || standard.value == null || typeof v !== "number" || isNaN(v)) {
    return "";
  }
  const isGood = standard.direction === "lower" ? v <= standard.value : v >= standard.value;
  return isGood ? "good" : "bad";
}
