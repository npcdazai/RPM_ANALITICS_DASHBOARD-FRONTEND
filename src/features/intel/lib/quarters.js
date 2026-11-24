/**
 * Financial-year quarters list generator (last 8 FY quarters).
 * Port of Mis_portal_manish/static/intel.html:251-260.
 * Quarters: Q1 Apr-Jun, Q2 Jul-Sep, Q3 Oct-Dec, Q4 Jan-Mar.
 */
export function buildFyQuarters(referenceDate = new Date()) {
  const qs = [];
  const t = new Date(referenceDate);

  for (let k = 0; k < 8; k++) {
    const d = new Date(t.getFullYear(), t.getMonth() - 3 * k, 1);
    const fyStart = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
    const qn = Math.floor(((d.getMonth() + 9) % 12) / 3) + 1;
    const sm = new Date(fyStart, 3 + 3 * (qn - 1), 1);
    const v = `${sm.getFullYear()}-${String(sm.getMonth() + 1).padStart(2, "0")}-01`;
    const endMonth = new Date(sm.getFullYear(), sm.getMonth() + 2, 1);
    const lab = `Q${qn} FY${String(fyStart).slice(2)}-${String(fyStart + 1).slice(2)} (${sm.toLocaleString("en", { month: "short" })}–${endMonth.toLocaleString("en", { month: "short", year: "numeric" })})`;

    if (!qs.some((x) => x.value === v)) {
      qs.push({ value: v, label: lab });
    }
  }

  return qs;
}
