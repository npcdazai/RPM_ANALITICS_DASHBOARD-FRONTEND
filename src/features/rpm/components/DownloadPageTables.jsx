import { Download } from "lucide-react";
import { canExport } from "@/lib/exportAccess";
import { downloadTables } from "@/features/collections/lib/xlsx";
import { readDomTables, textGridToTable } from "@/features/rpm/lib/domTables";

/* One "Download tables (Excel)" button for a page section: every table under
   `targetRef` (as shown, including hand-written ones) -> one sheet each. */
export default function DownloadPageTables({ targetRef, filename = "rpm_tables.xlsx", meta = [] }) {
  const run = () => {
    const tables = readDomTables(targetRef.current).map((t) => textGridToTable(t.name, t.grid));
    if (!tables.length) return;
    downloadTables(filename, tables, [["Downloaded", new Date().toLocaleString("en-IN")], ...meta]);
  };
  if (!canExport()) return null;
  return (
    <button type="button" onClick={run}
      className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50">
      <Download className="w-3.5 h-3.5" /> Download tables (Excel)
    </button>
  );
}
