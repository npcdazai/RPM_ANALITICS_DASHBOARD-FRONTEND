import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileClock, RefreshCcw } from "lucide-react";
import PagedDataTable from "@/components/table/PagedDataTable";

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
  const [actorQ, setActorQ] = useState("");
  const [outcome, setOutcome] = useState("");
  const [total, setTotal] = useState(0);
  const qc = useQueryClient();

  // debounce the free-text actor filter so typing doesn't fire a request per key
  useEffect(() => {
    const t = setTimeout(() => setActorQ(actor.trim()), 300);
    return () => clearTimeout(t);
  }, [actor]);

  const params = useMemo(
    () => ({
      ...(actionPrefix ? { action_prefix: actionPrefix } : {}),
      ...(actorQ ? { actor: actorQ } : {}),
      ...(outcome ? { outcome } : {}),
    }),
    [actionPrefix, actorQ, outcome],
  );

  const refresh = () => qc.invalidateQueries({ queryKey: ["paged", "/admin/audit/page"] });

  function resetFilters() {
    setActionPrefix("");
    setActor("");
    setOutcome("");
  }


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
              Most recent first · {total.toLocaleString("en-IN")} matching row{total === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={refresh}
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

      {/* Table — server-side pagination + infinite scroll (GET /admin/audit/page) */}
      <PagedDataTable
        url="/admin/audit/page"
        params={params}
        defaultSort="ts"
        defaultPageSize={PAGE_SIZE}
        searchable
        searchPlaceholder="Search action, actor, IP, metadata…"
        emptyText="No rows match the current filters."
        onTotal={setTotal}
        maxHeight={640}
        columns={AUDIT_COLUMNS}
      />
    </div>
  );
}

const AUDIT_COLUMNS = [
  { key: "ts", label: "When", sortable: true,
    render: (v) => <span className="text-xs text-gray-500 whitespace-nowrap">{formatTs(v)}</span> },
  { key: "actor_username", label: "Actor", sortable: true,
    render: (v, r) => (
      <div className="text-xs">
        <div className="font-medium text-gray-900">{v || "—"}</div>
        {r.actor_role && <div className="text-[10px] uppercase tracking-wider text-gray-400">{r.actor_role}</div>}
      </div>
    ) },
  { key: "action", label: "Action", sortable: true,
    render: (v) => <span className="text-xs font-mono text-gray-800 whitespace-nowrap">{v}</span> },
  { key: "outcome", label: "Outcome", sortable: true,
    render: (v) => (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] uppercase tracking-wider font-semibold ${
        OUTCOME_STYLES[v] || "bg-gray-100 text-gray-700"}`}>{v}</span>
    ) },
  { key: "client_ip", label: "IP", sortable: true,
    render: (v) => <span className="text-xs font-mono text-gray-500">{v || "—"}</span> },
  { key: "metadata", label: "Metadata",
    render: (v) => (v ? (
      <pre className="max-w-[420px] overflow-x-auto text-[11px] bg-gray-50 border border-gray-100 rounded p-2 text-gray-700">
        {JSON.stringify(v, null, 2)}
      </pre>
    ) : <span className="text-gray-400">—</span>) },
];

function formatTs(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch {
    return iso;
  }
}
