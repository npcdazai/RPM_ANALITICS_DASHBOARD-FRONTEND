/** Raw channel key -> its group ({id, slug, name}) from the groups list. */
export function groupIndex(groups) {
  const out = {};
  for (const g of groups || []) {
    for (const m of g.members || []) out[m.key ?? m] = { id: g.id, slug: g.slug, name: g.name };
  }
  return out;
}

/** Search a raw channel row by key, label, spellings and group name (case-insensitive). */
export function matchesChannel(row, q) {
  const n = String(q || "").trim().toLowerCase();
  if (!n) return true;
  return [row.key, row.label, row.group, ...(row.variants || [])]
    .some((v) => v && String(v).toLowerCase().includes(n));
}

/** After a rename the slug changes: point a channel filter at the new slug. */
export function applyGroupRename(channels, oldSlug, newSlug) {
  return (channels || []).map((c) => (c === `group:${oldSlug}` ? `group:${newSlug}` : c));
}
