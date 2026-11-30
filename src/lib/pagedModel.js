/*
 * Pure model behind usePagedInfinite (pagination + infinite scroll over the
 * shared paging contract). Kept React-free so it is unit-tested directly.
 */

/** Next page to load for infinite scroll, or undefined at the end. */
export const nextPageParam = (last) => (last?.has_next ? last.page + 1 : undefined);

/** Flatten loaded pages into rows, dropping any row whose key was already seen. */
export function mergeRows(pages, rowKey = (r, i) => r._id ?? r.id ?? i) {
  const seen = new Set();
  const out = [];
  let i = 0;
  for (const p of pages ?? []) {
    for (const r of p?.rows ?? []) {
      const k = rowKey(r, i++);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}

/**
 * Position info for a window that starts at `startPage` and holds `loaded`
 * rows: first / last row number, current page (last loaded), total pages.
 *
 * `total` is null for database-paged tables (the backend no longer counts
 * every matching row); totalPages is then null too and navigation relies on
 * `has_next` only.
 */
export function windowInfo({ startPage, pageSize, loaded, total, lastPage }) {
  const currentPage = lastPage ?? startPage;
  if (total == null) {
    const firstRow = loaded ? (startPage - 1) * pageSize + 1 : 0;
    const lastRow = loaded ? (startPage - 1) * pageSize + loaded : 0;
    return { totalPages: null, firstRow, lastRow, currentPage };
  }
  const totalPages = Math.max(1, Math.ceil((total || 0) / pageSize));
  const firstRow = total ? (startPage - 1) * pageSize + 1 : 0;
  const lastRow = total ? Math.min(total, (startPage - 1) * pageSize + loaded) : 0;
  return { totalPages, firstRow, lastRow, currentPage };
}

/** Clamp a requested page into 1..totalPages (only ≥ 1 when totalPages is unknown). */
export const clampPage = (n, totalPages) =>
  totalPages == null ? Math.max(1, n) : Math.min(Math.max(1, n), Math.max(1, totalPages));

/** Query-string for one page request (filters first, paging keys win). */
export function pageRequestParams(params, { page, pageSize, sort, dir, q }) {
  return { ...(params || {}), page, page_size: pageSize, sort, dir, ...(q ? { q } : {}) };
}
