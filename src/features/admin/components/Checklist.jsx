/**
 * Grouped checkbox list. `items`: [{ value, label, hint?, group?, disabled? }].
 * `value`: array of selected values. Groups render with a select-all toggle.
 */
export default function Checklist({ items, value, onChange, disabled = false, columns = 2 }) {
  const selected = new Set(value);
  const groups = [];
  const byGroup = new Map();
  for (const it of items) {
    const g = it.group || "";
    if (!byGroup.has(g)) {
      byGroup.set(g, []);
      groups.push(g);
    }
    byGroup.get(g).push(it);
  }

  const toggle = (v) => {
    const next = new Set(selected);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onChange(items.map((i) => i.value).filter((x) => next.has(x)));
  };

  const toggleGroup = (g) => {
    const vals = byGroup.get(g).filter((i) => !i.disabled).map((i) => i.value);
    const all = vals.every((v) => selected.has(v));
    const next = new Set(selected);
    vals.forEach((v) => (all ? next.delete(v) : next.add(v)));
    onChange(items.map((i) => i.value).filter((x) => next.has(x)));
  };

  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const list = byGroup.get(g);
        const on = list.filter((i) => selected.has(i.value)).length;
        return (
          <div key={g || "_"}>
            {g && (
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  {g} <span className="text-gray-300 font-normal">({on}/{list.length})</span>
                </span>
                {!disabled && (
                  <button type="button" onClick={() => toggleGroup(g)}
                    className="text-[11px] text-primary-600 hover:underline">
                    {on === list.length ? "Clear" : "Select all"}
                  </button>
                )}
              </div>
            )}
            <div className={`grid gap-1.5 ${columns === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
              {list.map((it) => (
                <label key={it.value}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                    selected.has(it.value) ? "border-primary-300 bg-primary-50/60" : "border-gray-200"
                  } ${disabled || it.disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer hover:bg-gray-50"}`}>
                  <input type="checkbox" className="mt-0.5 accent-primary-600"
                    checked={selected.has(it.value)} disabled={disabled || it.disabled}
                    onChange={() => toggle(it.value)} />
                  <span className="min-w-0">
                    <span className="block text-gray-800">{it.label}</span>
                    {it.hint && <span className="block text-[11px] text-gray-400 truncate">{it.hint}</span>}
                  </span>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
