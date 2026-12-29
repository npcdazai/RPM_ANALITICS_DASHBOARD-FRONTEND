import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3,
  Download, Eye, Search, ShieldCheck, X,
} from "lucide-react";
import { formatCurrency, formatIndian } from "@/lib/format";
import SectionHeader from "@/components/SectionHeader";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { downloadRpmBiExport, useRpmBiExplorer } from "@/features/rpm/api";
import { biStateWithShared, mergeSharedIntoBi, useEnterpriseFilter, useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import RpmBiFilterBar from "@/features/rpm/components/RpmBiFilterBar";
import JourneyTimelineModal from "@/features/rpm/components/JourneyTimelineModal";

const DATASETS = [
  ["applications", "Applications & Journeys", "started_at"],
  ["loans", "Loans & Disbursals", "created_at"],
  ["rejections", "Rejections & Drop-offs", "started_at"],
  ["api_calls", "Lender API Calls", "called_at"],
];

const COLUMNS_BY_DS = {
  applications: [
    { key: "application_id", label: "Application ID" },
    { key: "customer_id", label: "Customer ID" },
    { key: "phone_masked", label: "Phone" },
    { key: "lender_name", label: "Lender", sortable: "lender" },
    { key: "step_label", label: "Step", sortable: "step" },
    { key: "overall_status", label: "Status", sortable: "status" },
    { key: "completion_percentage", label: "Done %" },
    { key: "utm_source", label: "Source" },
    { key: "loan_number", label: "Loan No." },
    { key: "principal_amount", label: "Principal" },
    { key: "workflow_started_at", label: "Started (IST)", sortable: "started_at" },
  ],
  loans: [
    { key: "loan_number", label: "Loan No." },
    { key: "application_id", label: "Application ID" },
    { key: "customer_id", label: "Customer ID" },
    { key: "lender_name", label: "Lender", sortable: "lender" },
    { key: "status", label: "Status", sortable: "status" },
    { key: "principal_amount", label: "Principal", sortable: "principal" },
    { key: "net_disbursed_amount", label: "Net Disb" },
    { key: "outstanding_amount", label: "Outstanding", sortable: "outstanding" },
    { key: "state", label: "State" },
    { key: "emp_type", label: "Employment" },
    { key: "created_at", label: "Created (IST)", sortable: "created_at" },
    { key: "disbursed_at", label: "Disbursed (IST)", sortable: "disbursed_at" },
  ],
  rejections: [
    { key: "application_id", label: "Application ID" },
    { key: "customer_id", label: "Customer ID" },
    { key: "lender_name", label: "Lender", sortable: "lender" },
    { key: "step_label", label: "Stopped Step", sortable: "step" },
    { key: "rejected_by", label: "Rejected By" },
    { key: "rejection_reason", label: "Reason", sortable: "reason" },
    { key: "utm_source", label: "Source" },
    { key: "workflow_started_at", label: "Started (IST)", sortable: "started_at" },
  ],
  api_calls: [
    { key: "called_at", label: "Called At (IST)", sortable: "called_at" },
    { key: "application_id", label: "Application ID" },
    { key: "lender_name", label: "Lender" },
    { key: "api_name", label: "Endpoint" },
    { key: "status_code", label: "HTTP" },
    { key: "ok", label: "Outcome" },
  ],
};

export default function RpmLeadExplorerPage() {
  const fState = useEnterpriseFilter("Last 30 days");
  /* Round 2: dates, Lender and Channel come from the shared bar (URL +
     localStorage); the enterprise panel keeps the other slices. */
  const rpmF = useRpmFilter("Last 30 days", {});
  const biFilter = mergeSharedIntoBi(fState.filter, rpmF.filter);
  const biState = biStateWithShared(fState, rpmF);
  const [dataset, setDataset] = useState("applications");
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  /* The page number resets whenever the shared filter changes: it is kept
     together with the filter it was chosen under. */
  const fKey = `${rpmF.range.from}|${rpmF.range.to}|${rpmF.lender}|${rpmF.channel}`;
  const [pageState, setPageState] = useState({ k: fKey, p: 1 });
  const page = pageState.k === fKey ? pageState.p : 1;
  const setPage = (v) => setPageState((st) => {
    const cur = st.k === fKey ? st.p : 1;
    return { k: fKey, p: typeof v === "function" ? v(cur) : v };
  });
  const [pageSize, setPageSize] = useState(25);
  const [sortState, setSortState] = useState({ key: "started_at", dir: "desc" });
  const [hiddenCols, setHiddenCols] = useState({});
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [inspectId, setInspectId] = useState(null);
  const [exporting, setExporting] = useState(false);

  const ex = useRpmBiExplorer({
    dataset,
    filter: biFilter,
    q,
    sort: sortState.key,
    dir: sortState.dir,
    page,
    pageSize,
  });

  const allCols = COLUMNS_BY_DS[dataset] || [];
  const visibleCols = useMemo(
    () => allCols.filter((c) => !hiddenCols[`${dataset}:${c.key}`]),
    [allCols, hiddenCols, dataset],
  );

  const switchDataset = (dsKey, defaultSort) => {
    setDataset(dsKey);
    setPage(1);
    setSortState({ key: defaultSort, dir: "desc" });
  };

  const toggleSort = (colKey) => {
    setPage(1);
    setSortState((prev) =>
      prev.key === colKey ? { key: colKey, dir: prev.dir === "desc" ? "asc" : "desc" } : { key: colKey, dir: "desc" },
    );
  };

  const handleExport = async (fmt) => {
    setExporting(true);
    try {
      await downloadRpmBiExport({
        format: fmt,
        dataset,
        filter: biFilter,
        q,
        sort: sortState.key,
        dir: sortState.dir,
      });
      toast.success(`Exported ${dataset}.${fmt}`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const d = ex.data || {};
  const rows = d.rows || [];

  const renderCell = (col, row) => {
    const val = row[col.key];
    if (val === null || val === undefined || val === "") return <span className="text-gray-400">—</span>;
    if (["principal_amount", "net_disbursed_amount", "outstanding_amount"].includes(col.key)) {
      return <span className="font-mono">{formatCurrency(val)}</span>;
    }
    if (col.key === "completion_percentage") return <span>{val}%</span>;
    if (col.key === "ok") {
      return (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${val ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {val ? "OK" : "FAIL"}
        </span>
      );
    }
    if (col.key.endsWith("_at") && typeof val === "string") return <span className="font-mono text-gray-500">{val.slice(0, 19)}</span>;
    if (["application_id", "customer_id", "loan_number", "phone_masked", "api_name"].includes(col.key)) {
      return <span className="font-mono text-gray-800">{val}</span>;
    }
    return <span className="truncate max-w-[200px] block" title={String(val)}>{String(val)}</span>;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Enterprise Lead &amp; Data Explorer</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Multi-filtered, server-paginated business record explorer with click-to-inspect 360° Journey Timeline &amp; PII-scrubbed exports
          </p>
        </div>
        <LiveBadge lastUpdated={ex.lastUpdated} onRefresh={ex.refetch} />
      </div>

      {/* Dataset tabs */}
      <div className="flex flex-wrap gap-2">
        {DATASETS.map(([k, lbl, defSort]) => (
          <button
            key={k}
            type="button"
            onClick={() => switchDataset(k, defSort)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              dataset === k
                ? "bg-primary-600 text-white shadow-sm"
                : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <RpmFilterBar f={rpmF} endpoints={["/rpm/bi/explorer"]} />

      <RpmBiFilterBar
        sharedFilter
        state={{
          ...biState,
          setRange: (r) => { setPage(1); fState.setRange(r); },
          setDim: (k, v) => { setPage(1); fState.setDim(k, v); },
        }}
        scope="explorer"
        showCompare={false}
        rightExtra={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport("csv")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 shadow-sm disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport("xlsx")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 text-white hover:bg-primary-700 shadow-sm disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
          </div>
        }
      />

      {/* Search + Column Visibility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <form
          onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(draft.trim()); }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Exact Application ID, Workflow ID, Customer ID, Loan No, or 10-digit phone"
              className="w-80 sm:w-96 border border-gray-200 rounded-xl pl-9 pr-8 py-2 text-xs bg-white shadow-sm outline-none focus:ring-2 focus:ring-primary-500"
            />
            {draft && (
              <button
                type="button"
                onClick={() => { setDraft(""); setQ(""); setPage(1); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary-600 text-white hover:bg-primary-700">
            Search
          </button>
        </form>

        <div className="relative">
          <button
            type="button"
            onClick={() => setColMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-gray-700 shadow-sm hover:bg-gray-50"
          >
            <Columns3 className="w-3.5 h-3.5" /> Columns ({visibleCols.length}/{allCols.length})
          </button>
          {colMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-xl border border-gray-200 z-40 p-2 space-y-1">
              {allCols.map((c) => {
                const key = `${dataset}:${c.key}`;
                const shown = !hiddenCols[key];
                return (
                  <label key={c.key} className="flex items-center gap-2 px-2 py-1 text-xs rounded hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shown}
                      onChange={() => setHiddenCols((p) => ({ ...p, [key]: shown }))}
                    />
                    <span>{c.label}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {ex.isPending && !ex.data ? (
        <LoadingSpinner />
      ) : ex.isError && !ex.data ? (
        <ErrorState error={ex.error} onRetry={ex.refetch} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto max-h-[540px]">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-primary-50 z-10">
                <tr>
                  {visibleCols.map((col) => {
                    const activeSort = col.sortable && sortState.key === col.sortable;
                    const Icon = !col.sortable ? null : !activeSort ? ArrowUpDown : sortState.dir === "asc" ? ArrowUp : ArrowDown;
                    return (
                      <th key={col.key} className="px-3 py-2.5 text-left font-semibold text-primary-800 whitespace-nowrap">
                        {col.sortable ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.sortable)}
                            className="inline-flex items-center gap-1 hover:text-primary-950"
                          >
                            {col.label}
                            <Icon className="w-3 h-3" />
                          </button>
                        ) : col.label}
                      </th>
                    );
                  })}
                  <th className="px-3 py-2.5 text-right font-semibold text-primary-800">Timeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCols.length + 1} className="px-4 py-10 text-center text-gray-400">
                      No matching records for active filters.
                    </td>
                  </tr>
                ) : (
                  rows.map((r, idx) => {
                    const targetId = r.application_id || r.workflow_id || r.loan_id;
                    return (
                      <tr
                        key={`${targetId}-${idx}`}
                        onClick={() => targetId && setInspectId(targetId)}
                        className="hover:bg-primary-50/40 cursor-pointer transition-colors"
                      >
                        {visibleCols.map((c) => (
                          <td key={c.key} className="px-3 py-2.5">{renderCell(c, r)}</td>
                        ))}
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {targetId ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-primary-700">
                              <Eye className="w-3.5 h-3.5" /> 360°
                            </span>
                          ) : "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-gray-50/60 text-xs">
            <span className="text-gray-500">
              Page <b className="text-gray-800">{d.page || page}</b> · Showing <b>{rows.length}</b> rows
            </span>
            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => { setPage(1); setPageSize(Number(e.target.value)); }}
                className="border border-gray-200 rounded-lg px-2 py-1 bg-white font-semibold text-gray-700"
              >
                {[10, 25, 50, 100].map((s) => <option key={s} value={s}>{s} / page</option>)}
              </select>
              <button
                type="button"
                disabled={!d.has_previous}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={!d.has_next}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold disabled:opacity-40"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-gray-500">
        <ShieldCheck className="w-4 h-4 mt-px text-primary-600 shrink-0" />
        Zero-PII policy enforced: full phone numbers, emails, PAN, Aadhaar, bank account numbers, IFSCs, and raw API payloads are omitted from explorer queries and CSV/Excel exports.
      </p>

      <JourneyTimelineModal
        identifier={inspectId}
        sectionLabel={`Explorer · ${dataset}`}
        onClose={() => setInspectId(null)}
      />
    </div>
  );
}
