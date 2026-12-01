import { NAV_SECTIONS } from "@/app/routes";

/**
 * Breadcrumb trail for a sidebar page, read from NAV_SECTIONS (the single
 * source of truth for navigation), so crumbs always match the sidebar:
 *   navTrail("/rejections") -> [{ label: "Key Metrics" }, { label: "Rejection Analysis", path: "/rejections" }]
 * Returns [] for a path that is not in the sidebar.
 */
export function navTrail(pathname) {
  for (const section of NAV_SECTIONS) {
    const item = (section.items || []).find((it) => it.path === pathname);
    if (item) return [{ label: section.label }, { label: item.label, path: item.path }];
  }
  return [];
}
