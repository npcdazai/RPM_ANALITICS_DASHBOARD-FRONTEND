/*
 * RapidMoney chart palette (16-Dec-2026 brand spec).
 *
 * One place, so every RapidMoney chart reads the same. The names say what the
 * colour MEANS, not what it looks like: a later brand change edits the hex
 * here and nothing else moves.
 */
export const RPM = {
  /* Volume in — the lighter green. */
  applications: "#A8D96C",
  /* Money out — the darker green, so it reads as the stronger outcome. */
  disbursals: "#258A20",
  /* Amount keeps the orange: it is the only non-green series, and the
     contrast is what lets a line survive on top of green bars. */
  amount: "#F59E0B",
  grid: "#E5EBDD",
  /* Trouble. Deliberately outside the green ramp — a rejection must never
     read as a shade of success. */
  rejected: "#D32F2F",
  /* Neutral baseline for "everything" bars a highlight sits against. */
  baseline: "#D3E8A8",
  brand: "#7DC400",
  sidebar: "#234A0B",
  background: "#F5F9E8",
};

/** Loan states carry meaning, so their colours follow the state. */
export const STATUS_COLOUR = {
  closed: "#258A20",
  active: "#7DC400",
  overdue: "#F59E0B",
  rejected: "#D32F2F",
  approved: "#A8D96C",
  agreement_signed: "#B8DC79",
  agreement_generated: "#D3E8A8",
  ready_for_disbursement: "#2B5A0D",
};

/** Shared axis/grid props, so charts do not drift apart one tweak at a time. */
export const GRID = { strokeDasharray: "3 3", vertical: false, stroke: RPM.grid };
export const AXIS = { tick: { fontSize: 11 } };
