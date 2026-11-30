import { describe, expect, it } from "vitest";
import { InfiniteQueryObserver, QueryClient } from "@tanstack/react-query";
import { clampPage, mergeRows, nextPageParam, pageRequestParams, windowInfo } from "./pagedModel";
import { pageWindow } from "./pageWindow";

/* A fake backend implementing the paging contract (app/services/_paging.py). */
const DATA = Array.from({ length: 103 }, (_, i) => ({ _id: `r${i}`, n: i, name: i % 3 ? `row ${i}` : `Rent ${i}` }));
function server(calls) {
  return async ({ page, page_size: size, sort = "n", dir = "asc", q }) => {
    calls?.push({ page, size, sort, dir, q });
    let rows = q ? DATA.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())) : DATA.slice();
    rows.sort((a, b) => (dir === "asc" ? a[sort] - b[sort] : b[sort] - a[sort]));
    const total = rows.length;
    const off = (page - 1) * size;
    rows = rows.slice(off, off + size);
    return { rows, total, page, page_size: size, pages: Math.max(1, Math.ceil(total / size)),
             has_next: off + rows.length < total, has_previous: page > 1, sort, dir, q: q || "" };
  };
}

/** The hook's query, driven by React Query's real infinite observer. */
function windowAt(client, { startPage, pageSize, sort = "n", dir = "asc", q = "" }, calls) {
  const fetchPage = server(calls);
  return new InfiniteQueryObserver(client, {
    queryKey: ["paged", "/t", "{}", pageSize, sort, dir, q, startPage],
    queryFn: ({ pageParam }) => fetchPage(pageRequestParams({}, { page: pageParam, pageSize, sort, dir, q })),
    initialPageParam: startPage,
    getNextPageParam: nextPageParam,
  });
}
const ids = (res) => mergeRows(res.data.pages).map((r) => r._id);

describe("pagedModel", () => {
  it("nextPageParam follows has_next", () => {
    expect(nextPageParam({ page: 2, has_next: true })).toBe(3);
    expect(nextPageParam({ page: 5, has_next: false })).toBeUndefined();
    expect(nextPageParam(undefined)).toBeUndefined();
  });

  it("mergeRows de-duplicates by key, keeps order", () => {
    const pages = [{ rows: [{ _id: 1 }, { _id: 2 }] }, { rows: [{ _id: 2 }, { _id: 3 }] }];
    expect(mergeRows(pages).map((r) => r._id)).toEqual([1, 2, 3]);
  });

  it("windowInfo: range, current page and totals", () => {
    expect(windowInfo({ startPage: 3, pageSize: 25, loaded: 50, total: 103, lastPage: 4 }))
      .toEqual({ totalPages: 5, firstRow: 51, lastRow: 100, currentPage: 4 });
    expect(windowInfo({ startPage: 5, pageSize: 25, loaded: 3, total: 103, lastPage: 5 }).lastRow).toBe(103);
    expect(windowInfo({ startPage: 1, pageSize: 25, loaded: 0, total: 0 })).toEqual(
      { totalPages: 1, firstRow: 0, lastRow: 0, currentPage: 1 });
  });

  it("windowInfo: uncounted tables (total null) keep the row range, no page count", () => {
    expect(windowInfo({ startPage: 3, pageSize: 25, loaded: 50, total: null, lastPage: 4 }))
      .toEqual({ totalPages: null, firstRow: 51, lastRow: 100, currentPage: 4 });
    expect(windowInfo({ startPage: 1, pageSize: 25, loaded: 0, total: null })).toEqual(
      { totalPages: null, firstRow: 0, lastRow: 0, currentPage: 1 });
  });

  it("clampPage with an unknown page count only clamps the lower bound", () => {
    expect([clampPage(0, null), clampPage(7, null), clampPage(-3, undefined)]).toEqual([1, 7, 1]);
  });

  it("clampPage and pageWindow", () => {
    expect([clampPage(0, 5), clampPage(9, 5), clampPage(3, 5), clampPage(2, 0)]).toEqual([1, 5, 3, 1]);
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(5, 10)).toEqual([1, "gap1", 4, 5, 6, "gap4", 10]);
    expect(pageWindow(2, 3)).toEqual([1, 2, 3]);
  });

  it("pageRequestParams: filters kept, paging keys win, empty search omitted", () => {
    expect(pageRequestParams({ date_from: "2026-11-01", page: 9 }, { page: 2, pageSize: 50, sort: "n", dir: "desc", q: "" }))
      .toEqual({ date_from: "2026-11-01", page: 2, page_size: 50, sort: "n", dir: "desc" });
  });
});

describe("pagination + infinite scroll together (React Query InfiniteQueryObserver)", () => {
  it("initial load → scroll appends pages → stops at the end; nothing missing or duplicated", async () => {
    const client = new QueryClient();
    const calls = [];
    const obs = windowAt(client, { startPage: 1, pageSize: 25 }, calls);
    let res = await obs.refetch();
    expect(ids(res)).toEqual(DATA.slice(0, 25).map((r) => r._id));
    while (res.hasNextPage) res = await obs.fetchNextPage();
    expect(ids(res)).toEqual(DATA.map((r) => r._id));               // all 103, in order, once
    expect(calls.map((c) => c.page)).toEqual([1, 2, 3, 4, 5]);       // one request per page, then stop
    expect(res.hasNextPage).toBe(false);
  });

  it("jump to page 3, then scroll: continues 4, 5 with no overlap", async () => {
    const client = new QueryClient();
    const obs = windowAt(client, { startPage: 3, pageSize: 25 });
    let res = await obs.refetch();
    expect(ids(res)).toEqual(DATA.slice(50, 75).map((r) => r._id));
    await obs.fetchNextPage();
    res = await obs.fetchNextPage();
    expect(ids(res)).toEqual(DATA.slice(50).map((r) => r._id));
    const info = windowInfo({ startPage: 3, pageSize: 25, loaded: ids(res).length, total: 103,
                              lastPage: res.data.pages.at(-1).page });
    expect(info).toEqual({ totalPages: 5, firstRow: 51, lastRow: 103, currentPage: 5 });
  });

  it("scroll then page navigation: Next after scrolling to page 3 starts a window at page 4", async () => {
    const client = new QueryClient();
    let obs = windowAt(client, { startPage: 1, pageSize: 25 });
    await obs.refetch();
    await obs.fetchNextPage();
    let res = await obs.fetchNextPage();
    const current = res.data.pages.at(-1).page;
    expect(current).toBe(3);
    obs = windowAt(client, { startPage: current + 1, pageSize: 25 });       // "Next"
    res = await obs.refetch();
    expect(ids(res)).toEqual(DATA.slice(75, 100).map((r) => r._id));
  });

  it("page-size change and sort change reload from page 1 in the new order", async () => {
    const client = new QueryClient();
    let res = await windowAt(client, { startPage: 1, pageSize: 100 }).refetch();
    expect(ids(res)).toHaveLength(100);
    expect(res.hasNextPage).toBe(true);
    res = await windowAt(client, { startPage: 1, pageSize: 10, dir: "desc" }).refetch();
    expect(ids(res)).toEqual(DATA.slice(93).reverse().map((r) => r._id));
  });

  it("search narrows the total and pages within the matches", async () => {
    const client = new QueryClient();
    const obs = windowAt(client, { startPage: 1, pageSize: 10, q: "rent" });
    let res = await obs.refetch();
    const total = res.data.pages[0].total;
    expect(total).toBe(35);
    while (res.hasNextPage) res = await obs.fetchNextPage();
    expect(ids(res)).toHaveLength(35);
    expect(mergeRows(res.data.pages).every((r) => r.name.startsWith("Rent"))).toBe(true);
  });

  it("a second fetchNextPage while one is running does not duplicate the request", async () => {
    const client = new QueryClient();
    const calls = [];
    const obs = windowAt(client, { startPage: 1, pageSize: 25 }, calls);
    await obs.refetch();
    const a = obs.fetchNextPage({ cancelRefetch: false });
    const b = obs.fetchNextPage({ cancelRefetch: false });
    const res = await Promise.all([a, b]).then((r) => r[1]);
    expect(calls.map((c) => c.page)).toEqual([1, 2]);
    expect(ids(res)).toEqual(DATA.slice(0, 50).map((r) => r._id));
  });
});
