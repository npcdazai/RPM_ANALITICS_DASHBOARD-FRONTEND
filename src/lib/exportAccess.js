import api from "@/lib/apiClient";

/*
 * Download permission (dash.export, 29-Dec-2026). Tables build their Excel /
 * CSV file in the browser, so the check sits where every file is made, and each
 * download is reported to the audit log. This keeps honest users within their
 * role; it cannot stop someone copying what is already on their screen.
 */
let allowed = true;
export const setExportAccess = (ok) => { allowed = Boolean(ok); };
export const canExport = () => allowed;

/** true when the file may be made; also records the download. */
export function startExport(file, rows = 0) {
  if (!allowed) return false;
  api.post("/rpm/export-log", { file, rows }).catch(() => { /* never block a download on its log */ });
  return true;
}
