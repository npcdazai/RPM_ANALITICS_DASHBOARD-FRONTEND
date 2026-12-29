import { startExport } from "@/lib/exportAccess";

/**
 * Client-side CSV generator with UTF-8 BOM.
 */
export function csvOf(section) {
  if (!section) return "\uFEFF";
  const cols = section.columns || [];
  const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';

  const header = cols.map((c) => q(c.label ?? c[1] ?? "")).join(",");
  const rows = [...(section.rows || []), ...(section.total ? [section.total] : [])];

  const lines = rows.map((r) =>
    cols
      .map((c) => {
        const key = c.key ?? c[0];
        return q(r[key]);
      })
      .join(","),
  );

  return "\uFEFF" + [header, ...lines].join("\n");
}

export function downloadCsv(filename, csvText) {
  if (!startExport(filename, Math.max(csvText.split("\n").length - 1, 0))) return;
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
