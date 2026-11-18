import { useMemo, useState } from "react";
import { FileClock, Loader2, RefreshCcw } from "lucide-react";
import { useAudit } from "../api";

const OUTCOME_STYLES = {
  ok: "bg-emerald-50 text-emerald-700",
  denied: "bg-red-50 text-red-700",
  failure: "bg-amber-50 text-amber-700",
};

const ACTION_PRESETS = [
  { label: "All", value: "" },
  { label: "Auth", value: "auth." },
  { label: "Admin · user", value: "admin.user." },
  { label: "Admin · group", value: "admin.group." },
  { label: "RBAC denials", value: "rbac." },
  { label: "Export", value: "export." },
];

const PAGE_SIZE = 50;

/**
 * Audit log viewer (/admin/audit).
 *
 * Reads qcm.audit via `GET /api/admin/audit`. Filters are server-side so
 * we never pull more than one page. Metadata is rendered as JSON — the
 * shape varies per action and mirroring one row-type per action would be
 * more noise than help.
 */
export default function AuditPage() {
  const [actionPrefix, setActionPrefix] = useState("");
  const [actor, setActor] = useState("");
  const [outcome, setOutcome] = useState("");
  const [page, setPage] = useState(0);

  const params = useMemo(
    () => ({
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
      action_prefix: actionPrefix || undefined,
      actor: actor.trim() || undefined,
      outcome: outcome || undefined,
    }),
    [actionPrefix, actor, outcome, page],
  );

  const q = useAudit(params);

  function resetFilters() {
    setActionPrefix("");
    setActor("");
    setOutcome("");
    setPage(0);
  }

  const rows = q.data ?? [];

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
            <FileClock className="w-5 h-5 text-primary-700" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-gray-900">Audit log</h1>
            <p className="text-sm text-gray-500">
              Most recent first · {rows.length} row{rows.length === 1 ? "" : "s"} shown
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => q.refetch()}
          className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
        >
          <RefreshCcw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-6 flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-1.5">
          {ACTION_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setActionPrefix(p.value);
                setPage(0);
              }}
              className={`text-xs px-2.5 py-1.5 rounded-md border transition-colors ${
                actionPrefix === p.value
                  ? "bg-accent-700 border-accent-700 text-white"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
            Actor
          </label>
          <input
            type="text"
            value={actor}
            onChange={(e) => {
              setActor(e.target.value);
              setPage(0);
            }}
            placeholder="username"
            className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
            Outcome
          </label>
          <select
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value);
              setPage(0);
            }}
            className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none"
          >
            <option value="">any</option>
            <option value="ok">ok</option>
            <option value="denied">denied</option>
            <option value="failure">failure</option>
          </select>
        </div>
        {(actionPrefix || actor || outcome) && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs px-3 py-1.5 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        {q.isLoading ? (
          <div className="flex items-center gap-3 p-8 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading…
          </div>
        ) : q.error ? (
          <div className="p-6 text-sm text-red-700 bg-red-50">
            {q.error?.response?.status === 403
              ? "You need the superadmin role to view this page."
              : "Could not load audit log."}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-gray-400 text-sm">
            No rows match the current filters.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="text-left px-4 py-3">When</th>
                <th className="text-left px-4 py-3">Actor</th>
                <th className="text-left px-4 py-3">Action</th>
                <th className="text-left px-4 py-3">Outcome</th>
                <th className="text-left px-4 py-3">IP</th>
                <th className="text-left px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-gray-50 last:border-0 align-top">
                  <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                    {formatTs(r.ts)}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-gray-900">
                      {r.actor_username || "—"}
                    </div>
                    {r.actor_role && (
                      <div className="text-[10px] uppercase tracking-wider text-gray-400">
                        {r.actor_role}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-gray-800 whitespace-nowrap">
                    {r.action}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] uppercase tracking-wider font-semibold ${
                        OUTCOME_STYLES[r.outcome] || "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {r.outcome}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-gray-500">
                    {r.client_ip || "—"}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r.metadata ? (
                      <pre className="max-w-[420px] overflow-x-auto text-[11px] bg-gray-50 border border-gray-100 rounded p-2 text-gray-700">
                        {JSON.stringify(r.metadata, null, 2)}
                      </pre>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pager */}
      <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
        <div>
          Page {page + 1}
          {q.isFetching && " · refreshing…"}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="px-3 py-1.5 rounded-md border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            ← Newer
          </button>
          <button
            type="button"
            disabled={rows.length < PAGE_SIZE}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-md border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Older →
          </button>
        </div>
      </div>
    </div>
  );
}

function formatTs(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch {
    return iso;
  }
}
