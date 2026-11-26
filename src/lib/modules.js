/**
 * Module catalogue: mirror of backend app/auth/modules.py (keys MUST match).
 * A page shows when the user holds its permission AND its module. The
 * backend enforces both; these checks only decide what to render.
 */
export const MODULES = [
  { key: "overview", label: "Dashboard", group: "Overview" },
  { key: "business", label: "Business", group: "Lending intelligence" },
  { key: "sources", label: "Sources & lenders", group: "Lending intelligence" },
  { key: "journey", label: "Journey", group: "Lending intelligence" },
  { key: "collections", label: "Collections", group: "Lending intelligence" },
  { key: "money", label: "Money", group: "Lending intelligence" },
  { key: "records", label: "Records", group: "Lending intelligence" },
  { key: "analytics", label: "Analytics", group: "Classic dashboards" },
  { key: "metrics", label: "Key metrics", group: "Classic dashboards" },
  { key: "admin", label: "Administration", group: "Admin" },
];

export const MODULE_KEYS = MODULES.map((m) => m.key);
export const DEFAULT_MODULES = MODULE_KEYS.filter((k) => k !== "admin");

/** Sidebar section label -> module key (routes.jsx sections). */
export const SECTION_MODULE = {
  Overview: "overview",
  Business: "business",
  "Sources & lenders": "sources",
  Journey: "journey",
  Collections: "collections",
  Money: "money",
  Records: "records",
  Analytics: "analytics",
  "Key Metrics": "metrics",
  Admin: "admin",
};

export function sanitizeModules(keys) {
  const wanted = new Set(keys || []);
  return MODULE_KEYS.filter((k) => wanted.has(k));
}
