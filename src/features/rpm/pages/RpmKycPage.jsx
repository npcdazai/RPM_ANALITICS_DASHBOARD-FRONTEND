import {
  ShieldCheck, ScanFace, CreditCard, Banknote, CheckCircle, Users,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, LabelList,
} from "recharts";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmKycFunnel } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

const STAGE_ICON = {
  "KYC started": Users, "Credit checked": CreditCard, "Selfie uploaded": ScanFace,
  "Face matched": ShieldCheck, "Assessment fee paid": Banknote, "Lender approved": CheckCircle,
};

export default function RpmKycPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const kyc = useRpmKycFunnel(filter);

  if (kyc.isPending) return <LoadingSpinner />;
  if (kyc.isError && !kyc.data) return <ErrorState error={kyc.error} onRetry={kyc.refetch} />;

  const d = kyc.data || {};
  const stages = d.stages || [];
  /* Weakest stage by share — the one worth acting on, named rather than left
     for the reader to spot. "KYC started" is the 100% baseline, so it is not
     a candidate. */
  const weakest = stages.slice(1).reduce(
    (w, s) => (w === null || (s.pct ?? 0) < (w.pct ?? 0) ? s : w), null);

  return (
    <div className="space-y-6">
      <h1 className="page-title">KYC &amp; Verification</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={kyc.lastUpdated} onRefresh={kyc.refetch} />
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/kyc/funnel"]} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="KYC Started" value={formatIndian(d.started)} theme="blue" icon={Users}
                 subtitle={`${formatIndian(d.users)} distinct users`} />
        <KPICard label="Lender Approved" value={formatIndian(stages.find((s) => s.stage === "Lender approved")?.n)}
                 theme="green" icon={CheckCircle}
                 subtitle={`${stages.find((s) => s.stage === "Lender approved")?.pct ?? 0}% of KYC started`} />
        <KPICard label="Lender Rejected" value={formatIndian(d.lender_rejected)} theme="red" icon={ShieldCheck}
                 subtitle="refused at the KYC stage" />
        <KPICard label="Avg Face Confidence" value={d.avg_face_confidence ?? "—"} theme="purple" icon={ScanFace}
                 subtitle="where face match verified" />
      </div>

      <SectionHeader icon={ShieldCheck} title="Verification Stages" />
      <ChartCard
        title="Stage completion"
        subtitle="Each stage against KYC records started — not a cumulative funnel, the chain is not strictly ordered"
      >
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={stages} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="stage" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={60} />
            <YAxis {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, n, p) => [`${formatIndian(v)} (${p.payload.pct}%)`, "Records"]} />
            <Bar dataKey="n" radius={[6, 6, 0, 0]}>
              <LabelList dataKey="pct" position="top" formatter={(v) => `${v}%`} style={{ fontSize: 11 }} />
              {stages.map((s) => (
                <Cell key={s.stage} fill={s.stage === weakest?.stage ? RPM.rejected : RPM.disbursals} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ClassTable title="Stage detail" subtitle={weakest ? `Weakest stage: ${weakest.stage} (${weakest.pct}%)` : ""}
        totalRow={false}
        columns={[
          { key: "stage", label: "Stage", fmt: "text", render: (s) => {
            const Icon = STAGE_ICON[s.stage] || CheckCircle;
            return <span className="flex items-center gap-2"><Icon className="w-4 h-4 text-gray-400" />{s.stage}</span>;
          } },
          { key: "n", label: "Records", fmt: "int" },
          { key: "pct", label: "% of KYC started", fmt: "pct", render: (s) => (
            <span className={s.stage === weakest?.stage ? "font-semibold text-red-700" : ""}>{s.pct ?? 0}%</span>
          ) },
        ]}
        rows={stages} rowKey={(s) => s.stage}
        chart={{ x: "stage", series: ["n"] }} />
    </div>
  );
}
