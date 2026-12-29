const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Today's local date (IST in the browser), never toISOString(): that is UTC. */
export const isoToday = () => iso(new Date());

/** The date `n` days before ISO date `day`. */
export function daysBefore(day, n) {
  const [y, m, d] = String(day).split("-").map(Number);
  return iso(new Date(y, m - 1, d - n));
}
