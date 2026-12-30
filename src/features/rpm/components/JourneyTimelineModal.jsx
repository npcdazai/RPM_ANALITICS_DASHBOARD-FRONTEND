import { useState } from "react";
import {
  Activity, AlertTriangle, Banknote, Building2, CheckCircle2, Clock,
  Layers, ShieldCheck, Wallet, X, XCircle,
} from "lucide-react";
import Modal from "@/components/Modal";
import Breadcrumb from "@/components/Breadcrumb";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import { formatCurrency, formatIndian, formatRupees } from "@/lib/format";
import { useRpmBiJourneyTimeline } from "@/features/rpm/api";

const TABS = [
  ["timeline", "Journey Timeline"],
  ["steps", "Workflow Steps"],
  ["kyc", "KYC & BRE"],
  ["apis", "Lender APIs"],
  ["loan", "Loan & Repayments"],
];

const STATUS_BADGE = {
  completed: "bg-green-50 text-green-700 border-green-200",
  approved: "bg-green-50 text-green-700 border-green-200",
  active: "bg-primary-50 text-primary-800 border-primary-200",
  closed: "bg-gray-100 text-gray-700 border-gray-200",
  overdue: "bg-amber-50 text-amber-800 border-amber-200",
  in_progress: "bg-blue-50 text-blue-700 border-blue-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  failed: "bg-red-50 text-red-700 border-red-200",
};

const badgeCls = (s) => STATUS_BADGE[(s || "").toLowerCase()] || "bg-gray-50 text-gray-700 border-gray-200";

export default function JourneyTimelineModal({ identifier, sectionLabel = "Data Explorer", onClose }) {
  const [tab, setTab] = useState("timeline");
  const q = useRpmBiJourneyTimeline(identifier);

  const d = q.data || {};
  const s = d.summary || {};

  return (
    <Modal
      open={Boolean(identifier)}
      onClose={onClose}
      size="lg"
      title={`Application Journey Dossier · ${identifier || ""}`}
    >
      <div className="space-y-4 max-h-[76vh] overflow-y-auto pr-1">
        <Breadcrumb
          items={[
            { label: "RapidMoney BI" },
            { label: sectionLabel, onClick: onClose },
            { label: s.application_id || identifier || "Loading..." },
          ]}
        />

        {q.isPending ? (
          <LoadingSpinner />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={q.refetch} />
        ) : (
          <>
            {/* PII-Safe Identity & Current Posture Header */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-primary-50/60 border border-primary-100 rounded-xl p-3 text-xs">
              <div>
                <p className="text-gray-400 font-medium">Customer / Phone (Masked)</p>
                <p className="font-mono font-semibold text-gray-800 mt-0.5">
                  {s.customer_id || "—"} {s.phone_masked ? `(${s.phone_masked})` : ""}
                </p>
              </div>
              <div>
                <p className="text-gray-400 font-medium">Lender</p>
                <p className="font-semibold text-gray-800 mt-0.5 truncate" title={s.lender_name}>
                  {s.lender_name || "Unassigned"}
                </p>
              </div>
              <div>
                <p className="text-gray-400 font-medium">Current Step / Status</p>
                <p className="mt-0.5 flex items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeCls(s.overall_status)}`}>
                    {s.overall_status || "—"}
                  </span>
                  <span className="text-gray-700 font-medium truncate">{s.current_step_label || "—"}</span>
                </p>
              </div>
              <div>
                <p className="text-gray-400 font-medium">Loan / UTM / Geo</p>
                <p className="font-medium text-gray-700 mt-0.5 truncate">
                  {s.loan_status ? `${s.loan_status} · ` : ""}{s.state || "—"} · {s.utm_source || "(direct)"}
                </p>
              </div>
            </div>

            {/* Sub-tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-gray-100 pb-2">
              {TABS.map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    tab === k
                      ? "bg-primary-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {lbl}
                  {k === "steps" && d.steps ? ` (${d.steps.length})` : ""}
                  {k === "apis" && d.api_calls ? ` (${d.api_calls.length})` : ""}
                </button>
              ))}
            </div>

            {tab === "timeline" && (
              <div className="space-y-2">
                {(d.timeline || []).length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">No chronological events recorded.</p>
                ) : (
                  <ol className="relative border-l-2 border-primary-200 ml-3 space-y-3 py-1">
                    {(d.timeline || []).map((ev, idx) => (
                      <li key={idx} className="pl-4 relative">
                        <span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-primary-600 ring-2 ring-white" />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 font-semibold text-[10px]">
                              {ev.stage}
                            </span>
                            <span className="font-semibold text-gray-800">{ev.event}</span>
                            {ev.status && (
                              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${badgeCls(ev.status)}`}>
                                {ev.status}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-gray-400">{ev.ts}</span>
                        </div>
                        {ev.detail && <p className="text-[11px] text-red-700 mt-0.5 font-mono">{ev.detail}</p>}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}

            {tab === "steps" && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-gray-500 border-b border-gray-200">
                      <th className="py-2 pr-3">Step</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3 text-right">Duration (s)</th>
                      <th className="py-2 pr-3 text-right">Attempts</th>
                      <th className="py-2 pr-3">Started</th>
                      <th className="py-2 pr-3">Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(d.steps || []).map((st, idx) => (
                      <tr key={idx} className="border-b border-gray-100">
                        <td className="py-2 pr-3 font-medium text-gray-800">{st.step_name}</td>
                        <td className="py-2 pr-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeCls(st.status)}`}>
                            {st.status}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">{st.duration_seconds ?? "—"}</td>
                        <td className="py-2 pr-3 text-right">{st.attempts ?? 1}</td>
                        <td className="py-2 pr-3 font-mono text-gray-500">{st.started_at || "—"}</td>
                        <td className="py-2 pr-3 text-red-700 font-mono max-w-[200px] truncate" title={st.error_message || ""}>
                          {st.error_message || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "kyc" && (
              <div className="space-y-4 text-xs">
                {d.kyc ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-gray-50 rounded-xl p-3">
                    <div><span className="text-gray-400">KYC Status:</span> <b>{d.kyc.status}</b></div>
                    <div><span className="text-gray-400">PAN Verified:</span> <b>{String(d.kyc.is_pan_verified)}</b></div>
                    <div><span className="text-gray-400">eKYC Status:</span> <b>{d.kyc.ekyc_status || "—"}</b></div>
                    <div><span className="text-gray-400">Selfie / Face Match:</span> <b>{d.kyc.face_match_verified ? `Verified (${d.kyc.face_match_confidence})` : "Not verified"}</b></div>
                    <div><span className="text-gray-400">AF Confirmed:</span> <b>{String(d.kyc.assessment_fee_confirmed)}</b></div>
                    <div><span className="text-gray-400">Lender Approval:</span> <b>{d.kyc.lender_approval_status || "—"}</b></div>
                    <div><span className="text-gray-400">Employment / Income:</span> <b>{d.kyc.employment_type} ({d.kyc.income_range || "—"})</b></div>
                    <div><span className="text-gray-400">Location (Normalized):</span> <b>{d.kyc.city || "—"}, {d.kyc.state || "—"}</b></div>
                    <div title="Upstream CIBIL API returned 401 E0032011; valid scores unavailable">
                      <span className="text-gray-400">CIBIL Pull:</span>{" "}
                      <span className="text-amber-800 font-semibold">{d.kyc.cibil_status || "Unavailable"}</span>
                    </div>
                  </div>
                ) : <p className="text-gray-400">No KYC record linked.</p>}

                {(d.bre || []).length > 0 && (
                  <div>
                    <h4 className="font-semibold text-gray-700 mb-1.5">BRE Summary Evaluations</h4>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-gray-500 border-b border-gray-200">
                          <th className="py-1.5 pr-3">Decision</th>
                          <th className="py-1.5 pr-3 text-right">Passed / Total</th>
                          <th className="py-1.5 pr-3 text-right">Time (ms)</th>
                          <th className="py-1.5 pr-3">Date</th>
                          <th className="py-1.5 pr-3">Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.bre.map((b) => (
                          <tr key={b.bre_summary_id} className="border-b border-gray-100">
                            <td className="py-1.5 pr-3 font-semibold">{b.final_decision}</td>
                            <td className="py-1.5 pr-3 text-right">{b.rules_passed} / {b.total_rules}</td>
                            <td className="py-1.5 pr-3 text-right font-mono">{b.total_execution_time_ms}</td>
                            <td className="py-1.5 pr-3 font-mono text-gray-500">{b.evaluation_date}</td>
                            <td className="py-1.5 pr-3">{b.decision_reason || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === "apis" && (
              <div className="space-y-4">
                {(d.integrations || []).length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-gray-700 mb-1.5">Lender Integration Attempts</h4>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-gray-500 border-b border-gray-200">
                          <th className="py-1.5 pr-3">Integration ID</th>
                          <th className="py-1.5 pr-3">Approval Status</th>
                          <th className="py-1.5 pr-3 text-right">Approved Amt</th>
                          <th className="py-1.5 pr-3 text-right">Rate / Tenure</th>
                          <th className="py-1.5 pr-3">Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.integrations.map((ig) => (
                          <tr key={ig.integration_id} className="border-b border-gray-100">
                            <td className="py-1.5 pr-3 font-mono">{ig.integration_id}</td>
                            <td className="py-1.5 pr-3 font-semibold">{ig.approval_status}</td>
                            <td className="py-1.5 pr-3 text-right">{ig.approved_amount ? formatCurrency(ig.approved_amount) : "—"}</td>
                            <td className="py-1.5 pr-3 text-right">{ig.approved_interest_rate || "—"}% / {ig.approved_tenure || "—"}d</td>
                            <td className="py-1.5 pr-3 text-red-700">{ig.rejection_reason || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-semibold text-gray-700 mb-1.5">Lender API Calls (Payloads Scrubbed)</h4>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-gray-500 border-b border-gray-200">
                        <th className="py-1.5 pr-3">Called At (IST)</th>
                        <th className="py-1.5 pr-3">Endpoint</th>
                        <th className="py-1.5 pr-3">Lender</th>
                        <th className="py-1.5 pr-3">HTTP</th>
                        <th className="py-1.5 pr-3">Outcome</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(d.api_calls || []).map((c, idx) => (
                        <tr key={idx} className="border-b border-gray-100">
                          <td className="py-1.5 pr-3 font-mono text-gray-500">{c.called_at}</td>
                          <td className="py-1.5 pr-3 font-mono">{c.api_name}</td>
                          <td className="py-1.5 pr-3 truncate max-w-[160px]">{c.lender_name}</td>
                          <td className="py-1.5 pr-3 font-mono">{c.status_code}</td>
                          <td className="py-1.5 pr-3">
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${c.ok ? badgeCls("completed") : badgeCls("failed")}`}>
                              {c.ok ? "OK" : "FAIL"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "loan" && (
              <div className="space-y-4 text-xs">
                {d.loan ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-gray-50 rounded-xl p-3">
                    <div><span className="text-gray-400">Loan Number:</span> <b className="font-mono">{d.loan.loan_number || "Not issued"}</b></div>
                    <div><span className="text-gray-400">Status:</span> <b>{d.loan.status}</b></div>
                    <div><span className="text-gray-400">Principal:</span> <b>{formatCurrency(d.loan.principal_amount)}</b></div>
                    <div><span className="text-gray-400">Net Disbursed:</span> <b>{formatCurrency(d.loan.disb_net)}</b></div>
                    <div><span className="text-gray-400">PF + GST:</span> <b>{formatRupees(d.loan.total_processing_fee)}</b></div>
                    <div><span className="text-gray-400">Rate / Tenure:</span> <b>{d.loan.interest_rate}% / {d.loan.tenure_days}d</b></div>
                    <div><span className="text-gray-400">Total Repaid:</span> <b>{formatCurrency(d.loan.total_repaid)}</b></div>
                    <div><span className="text-gray-400">Outstanding:</span> <b>{formatCurrency(d.loan.outstanding_amount)}</b></div>
                    <div><span className="text-gray-400">Bank / Mandate:</span> <b>{d.loan.bank_name || "—"} · {d.loan.mandate_status || "—"}</b></div>
                  </div>
                ) : <p className="text-gray-400">No loan row created for this journey.</p>}

                {(d.repayments || []).length > 0 && (
                  <div>
                    <h4 className="font-semibold text-gray-700 mb-1.5">Repayment Settlements (Deduplicated, IST)</h4>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-gray-500 border-b border-gray-200">
                          <th className="py-1.5 pr-3">Completed At (IST)</th>
                          <th className="py-1.5 pr-3">Method</th>
                          <th className="py-1.5 pr-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.repayments.map((rp, idx) => (
                          <tr key={idx} className="border-b border-gray-100">
                            <td className="py-1.5 pr-3 font-mono">{rp.completed_at_ist}</td>
                            <td className="py-1.5 pr-3">{rp.payment_method || "—"}</td>
                            <td className="py-1.5 pr-3 text-right font-semibold">{formatCurrency(rp.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
