import { createContext, useContext, useEffect } from "react";

// ── Excel registry: every table of the open tab registers its export ────────
export const ExportCtx = createContext(null);

/** Register an export spec (see lib/xlsx tableToSheet) under `id` while mounted. */
export function useRegisterExport(id, spec) {
  const reg = useContext(ExportCtx);
  useEffect(() => {
    if (reg && id && spec) reg.tables.set(id, spec);
  }, [reg, id, spec]);
  useEffect(() => () => { if (reg && id) reg.tables.delete(id); }, [reg, id]);
}

