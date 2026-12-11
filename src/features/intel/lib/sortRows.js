/** Rows sorted by `sort.key` (numbers numerically, text A-Z; empty cells last). */
export function sortRows(rows, sort) {
  if (!sort?.key) return rows;
  const dir = sort.dir === "asc" ? 1 : -1;
  const empty = (v) => v === null || v === undefined || v === "";
  return [...rows].sort((a, b) => {
    const x = a[sort.key];
    const y = b[sort.key];
    if (empty(x) || empty(y)) return empty(x) - empty(y);
    if (typeof x === "number" && typeof y === "number") return (x - y) * dir;
    return String(x).localeCompare(String(y)) * dir;
  });
}
