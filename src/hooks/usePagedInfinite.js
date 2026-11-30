import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import api from "@/lib/apiClient";
import { clampPage, mergeRows, nextPageParam, pageRequestParams, windowInfo } from "@/lib/pagedModel";

/*
 * Server-side pagination AND infinite scrolling over one paged endpoint.
 *
 * Contract (backend app/services/_paging.py): GET <url>?page=&page_size=&sort=&dir=&q=
 *   → {rows, total, page, page_size, pages, has_next, has_previous, sort, dir, q}
 *   `total` / `pages` are null for database-paged tables (not counted); then
 *   `total` here is null, `totalPages` is null and Next follows `has_next`.
 *
 * Model — a "window" of consecutive pages:
 *   • the window starts at `startPage` (1 by default, or the page the user jumps to);
 *   • scrolling near the bottom appends startPage+1, +2, … (fetchNextPage);
 *   • Prev / Next / a page number start a NEW window at that page (fresh fetch,
 *     table scrolls to its top). Pages are disjoint offset ranges in one total,
 *     deterministic order, so neither path can duplicate or skip a row;
 *   • `currentPage` = the last page loaded in the window (what Next continues from);
 *   • changing filters (`params`), search, sort or page size resets to page 1.
 *
 * React Query gives: one request per key (dedupe), AbortSignal cancellation of
 * superseded requests, and no parallel next-page fetches (guarded below too).
 * Rows are additionally de-duplicated by `rowKey` as a safety net.
 */
export default function usePagedInfinite({
  url,
  params,
  initial,                 // page-1 envelope already in hand (skips the first request)
  defaultSort,
  defaultDir = "desc",
  defaultPageSize = 25,
  rowKey = (r, i) => r._id ?? r.id ?? i,
  searchDelay = 300,
  enabled = true,
}) {
  const [pageSize, setPageSizeState] = useState(initial?.page_size || defaultPageSize);
  const [sort, setSort] = useState({ key: initial?.sort || defaultSort, dir: initial?.dir || defaultDir });
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [startPage, setStartPage] = useState(1);

  // debounced search → resets to page 1
  useEffect(() => {
    const t = setTimeout(() => {
      setQ((prev) => {
        const next = searchInput.trim();
        if (next !== prev) setStartPage(1);
        return next;
      });
    }, searchDelay);
    return () => clearTimeout(t);
  }, [searchInput, searchDelay]);

  // filters changed → back to page 1
  const paramsKey = JSON.stringify(params ?? {});
  const lastParams = useRef(paramsKey);
  useEffect(() => {
    if (lastParams.current !== paramsKey) {
      lastParams.current = paramsKey;
      setStartPage(1);
    }
  }, [paramsKey]);

  const isDefaultView =
    startPage === 1 && !q && sort.key === (initial?.sort || defaultSort) &&
    sort.dir === (initial?.dir || defaultDir) && pageSize === (initial?.page_size || defaultPageSize);

  const query = useInfiniteQuery({
    queryKey: ["paged", url, paramsKey, pageSize, sort.key, sort.dir, q, startPage],
    queryFn: ({ pageParam, signal }) =>
      api
        .get(url, {
          params: pageRequestParams(params, { page: pageParam, pageSize, sort: sort.key, dir: sort.dir, q }),
          signal,
        })
        .then((r) => r.data),
    initialPageParam: startPage,
    getNextPageParam: nextPageParam,
    initialData: isDefaultView && initial ? { pages: [initial], pageParams: [1] } : undefined,
    // the embedded page is fresh with the page payload; refetch only on demand
    staleTime: isDefaultView && initial ? 60_000 : 0,
    enabled: enabled && Boolean(url),
  });

  const keyRef = useRef(rowKey);
  keyRef.current = rowKey;
  const pages = query.data?.pages;
  const last = pages?.[pages.length - 1];
  const rows = useMemo(() => mergeRows(pages, (r, i) => keyRef.current(r, i)), [pages]);

  // null = not counted by the backend (don't fall back to a stale page-1 total)
  const total = last ? (last.total ?? null) : (initial?.total ?? null);
  const { totalPages, currentPage, firstRow, lastRow } = windowInfo({
    startPage, pageSize, loaded: rows.length, total, lastPage: last?.page,
  });

  const { hasNextPage, isFetchingNextPage, fetchNextPage, isFetching } = query;
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetching) fetchNextPage({ cancelRefetch: false });
  }, [hasNextPage, isFetchingNextPage, isFetching, fetchNextPage]);

  const goToPage = useCallback((n) => setStartPage(clampPage(n, totalPages)), [totalPages]);

  return {
    rows,
    total,
    totalPages,
    currentPage,
    startPage,
    firstRow,
    lastRow,
    pageSize,
    sort,
    q,
    searchInput,
    hasNextPage: Boolean(hasNextPage),
    hasPreviousPage: currentPage > 1,
    isLoading: query.isPending || (query.isFetching && !isFetchingNextPage && !pages?.length),
    isRefreshing: query.isFetching && !isFetchingNextPage,
    isFetchingNextPage,
    error: query.error,
    refetch: query.refetch,
    loadMore,
    goToPage,
    nextPage: () => {
      if (hasNextPage) goToPage(currentPage + 1);
    },
    prevPage: () => goToPage(currentPage - 1),
    setPageSize: (n) => {
      setPageSizeState(n);
      setStartPage(1);
    },
    toggleSort: (key) => {
      setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));
      setStartPage(1);
    },
    setSearch: setSearchInput,
  };
}
