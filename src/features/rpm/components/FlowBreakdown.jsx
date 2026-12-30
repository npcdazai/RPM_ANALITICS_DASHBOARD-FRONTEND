import { useEffect } from "react";
import { X } from "lucide-react";
import { fmtCompact, formatIndian } from "@/lib/format";
import { useRpmFlowByLender, useRpmFlowBySource, useRpmFlowDaily, useRpmFlowRejections } from "@/features/rpm/api";
import { FLOW_ORDER, byLeadType, shortRange } from "@/features/rpm/lib/flow";

const day = (s) => new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

/** One list of bars: label, count, share of the total, optional amount. */
export function Bars({ title, rows, total, loading, empty = "Nothing in these dates." }) {
  const list = (rows || []).filter((r) => r.n);
  const top = Math.max(1, ...list.map((r) => r.n));
  const sum = total || list.reduce((a, r) => a + r.n, 0) || 1;
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary-700">{title}</h3>
      {loading ? <p className="text-sm text-gray-400">Loading…</p> : !list.length ? <p className="text-sm text-gray-400">{empty}</p> : (
        <ul className="space-y-2">
          {list.map((r) => (
            <li key={r.label} className="text-sm">
              <div className="flex justify-between gap-3">
                <span className="truncate text-gray-700" title={r.label}>{r.label}</span>
                <span className="whitespace-nowrap tabular-nums text-gray-900">
                  <b>{formatIndian(r.n)}</b>
                  <span className="text-gray-500"> · {((100 * r.n) / sum).toFixed(1)}%{r.amount ? ` · ${fmtCompact(r.amount)}` : ""}</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-gray-100">
                <div className="h-1.5 rounded-full bg-primary-500" style={{ width: `${(100 * r.n) / top}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** What is behind one headline card: who brought them, source, lender, fee or loan size, step, day. */
export default function FlowBreakdown({ step, filter, total, mix, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const ok = shortRange(filter);
  const src = useRpmFlowBySource(filter, ok);
  const ln = useRpmFlowByLender(filter);
  const daily = useRpmFlowDaily(filter, ok);
  const rej = useRpmFlowRejections(filter);

  const [, label, amount] = FLOW_ORDER.find(([k]) => k === step);
  const n = total?.[step] || 0;
  const pick = (rows, name) => [...(rows || [])].map((r) => ({ label: r[name], n: r[step], amount: amount ? r[amount] : null }))
    .sort((a, b) => b.n - a.n);
  const sources = pick(src.data?.rows, "source");
  const m = mix?.[step];
  const rest = sources.slice(12).reduce((a, r) => ({ ...a, n: a.n + r.n, amount: (a.amount || 0) + (r.amount || 0) }),
    { label: `${sources.length - 12} other sources`, n: 0, amount: 0 });

  return (
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label={`${label}: details`} data-testid="flow-breakdown"
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-xl">
        <header className="flex items-start justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{label}: {formatIndian(n)}</h2>
            <p className="text-sm text-gray-500">
              {filter.dateFrom ? `${day(filter.dateFrom)} to ${day(filter.dateTo)}` : "All dates"}{amount && total ? ` · ${fmtCompact(total[amount])}` : ""}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-5">
          {!ok && <p className="text-sm text-gray-500">Pick up to 93 days to see sources, customer type and days.</p>}
          {ok && step !== "signups" && (
            <Bars title="Fresh or repeat customer" total={n} loading={!m}
              rows={m && [{ label: "Fresh (first loan)", ...m.fresh }, { label: "Repeat", ...m.repeat }]} />
          )}
          {ok && step !== "signups" && total?.[`${step}_new`] !== undefined && (
            <Bars title="When they signed up" total={n}
              rows={[{ label: "In these dates", n: Math.min(n, total[`${step}_new`]) }, { label: "Earlier", n: Math.max(0, n - total[`${step}_new`]) }]} />
          )}
          {step === "af_paid" && ok && <Bars title="How much they paid" total={n} loading={!m}
            rows={m?.sizes.map((s) => ({ label: s.group, n: s.n, amount: s.amount }))} />}
          {step === "disbursed" && ok && <Bars title="Loan amount" total={n} loading={!m}
            rows={m?.sizes.map((s) => ({ label: s.group, n: s.n, amount: s.amount }))} />}
          {step === "rejected" && <Bars title="At which step" total={n} loading={!rej.data}
            rows={rej.data?.steps.map((s) => ({ label: s.label, n: s.n })).sort((a, b) => b.n - a.n)} />}
          {step === "rejected" && <Bars title="Who rejected" total={n} loading={!rej.data}
            rows={rej.data && [{ label: "Our checks", n: rej.data.ours }, { label: "Lender", n: rej.data.lender }]} />}
          {ok && !filter.channel && (
            <>
              <Bars title="In-house or channel partner" total={n} loading={!src.data} rows={pick(byLeadType(src.data?.rows), "lead_type")} />
              <Bars title="Source" total={n} loading={!src.data} rows={sources.length > 13 ? [...sources.slice(0, 12), rest] : sources} />
            </>
          )}
          {ok && filter.channel && <p className="text-sm text-gray-500">Clear the Channel filter to compare sources.</p>}
          {step !== "signups" && !filter.lender && <Bars title="Lender" total={n} loading={!ln.data} rows={pick(ln.data?.rows, "lender")} />}
          {ok && <Bars title="Day by day" total={n} loading={!daily.data}
            rows={daily.data && [...daily.data].reverse().map((d) => ({ label: day(d.day), n: d[step], amount: amount ? d[amount] : null }))} />}
        </div>
      </aside>
    </div>
  );
}
