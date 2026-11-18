import {
  FileCheck, Users, AlertCircle, UserCheck, TrendingUp, BarChart3, ArrowRight,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell,
} from "recharts";
import { formatIndian, fmtPct, fmtMonth } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { useKycSummary } from "@/features/metrics/api";

export default function KycPage() {
  const summary = useKycSummary();
  const data = summary.data;

  if (summary.isPending) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  const totalUsers = data.total_users || 0;
  const totalKyc = data.total_kyc || 0;
  const notStarted = totalUsers - totalKyc;
  const kycRate = totalUsers > 0 ? (totalKyc / totalUsers * 100) : 0;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Profile Analytics</h1>
      <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <ProductCard title="Total Profile Submitted" value={formatIndian(totalKyc)} subtitle="Users who submitted their profile" bgColor="#DCEBF8" iconColor="#1A70BE" icon={FileCheck} />
        <ProductCard title="Submission Rate" value={fmtPct(kycRate)} subtitle={`vs ${formatIndian(totalUsers)} sign ups`} bgColor="#EDF5FA" iconColor="#00457F" icon={TrendingUp} />
        <ProductCard title="Not Submitted" value={formatIndian(notStarted)} subtitle={`${fmtPct(totalUsers > 0 ? notStarted / totalUsers * 100 : 0)} of users`} bgColor="#FFF3DE" iconColor="#C24D05" icon={AlertCircle} />
        <ProductCard title="Total Users" value={formatIndian(totalUsers)} subtitle="All registered users" bgColor="#FDE8D7" iconColor="#9A3D08" icon={Users} />
      </div>

      {/* Status Donut + Monthly Trend */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="md:col-span-2">
          <ChartCard title="Profile Submission Breakdown" subtitle="Submitted vs Not Submitted">
            <ResponsiveContainer width="100%" height={340}>
              <PieChart>
                <Pie
                  data={[
                    { name: "Profile Submitted", value: totalKyc },
                    { name: "Not Submitted", value: notStarted },
                  ]}
                  dataKey="value"
                  nameKey="name"
                  cx="50%" cy="50%"
                  innerRadius={80} outerRadius={130}
                  paddingAngle={3}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  <Cell fill="#00457F" />
                  <Cell fill="#e5e7eb" />
                </Pie>
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="md:col-span-3">
          <ChartCard title="Monthly Profile Submission Trend" subtitle="Profile submissions by month">
            <ResponsiveContainer width="100%" height={340}>
              <BarChart data={data.kyc_monthly || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => formatIndian(v)} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} formatter={(v) => [formatIndian(v), "Profile Submitted"]} />
                <Bar dataKey="cnt" fill="#00457F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </div>

      {/* Conversion Funnel */}
      <SectionHeader icon={ArrowRight} title="Profile Submission Funnel" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-6">
          <div className="text-xs font-semibold text-primary-700 uppercase tracking-wide mb-1">Sign Ups</div>
          <div className="text-3xl font-bold text-primary-800">{formatIndian(totalUsers)}</div>
          <div className="mt-3 h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-primary-600 rounded-full" style={{ width: "100%" }} />
          </div>
          <div className="text-xs text-gray-400 mt-1">100% of total</div>
        </div>
        <div className="card p-6">
          <div className="text-xs font-semibold text-primary-700 uppercase tracking-wide mb-1">Profile Submitted</div>
          <div className="text-3xl font-bold text-primary-800">{formatIndian(totalKyc)}</div>
          <div className="mt-3 h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-primary-600 rounded-full" style={{ width: `${kycRate}%` }} />
          </div>
          <div className="text-xs text-gray-400 mt-1">{kycRate.toFixed(1)}% of total</div>
        </div>
      </div>

      {/* Drop-off Alert */}
      <div className="card p-4 bg-accent-50 border-accent-200 flex items-center gap-3">
        <div className="w-9 h-9 bg-accent-500 rounded-full flex items-center justify-center flex-shrink-0">
          <AlertCircle className="w-4 h-4 text-white" />
        </div>
        <div>
          <div className="text-sm font-semibold text-accent-800">
            Drop-off: {formatIndian(notStarted)} users ({fmtPct(totalUsers > 0 ? notStarted / totalUsers * 100 : 0)})
          </div>
          <div className="text-xs text-accent-600">Users who signed up but have not submitted their profile</div>
        </div>
      </div>

      {/* Monthly Sign Ups vs Profile Submitted */}
      <SectionHeader icon={BarChart3} title="Monthly Sign Ups vs Profile Submitted" />
      <ChartCard title="Monthly Conversion" subtitle="Sign ups and profile submissions side by side">
        <ResponsiveContainer width="100%" height={380}>
          <ComposedChart data={data.monthly_comparison || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
            <YAxis yAxisId="left" tickFormatter={(v) => formatIndian(v)} />
            <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}%`} />
            <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} />
            <Legend />
            <Bar yAxisId="left" dataKey="signups" name="Sign Ups" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
            <Bar yAxisId="left" dataKey="kyc" name="Profile Submitted" fill="#00457F" radius={[4, 4, 0, 0]} />
            <Line yAxisId="right" type="monotone" dataKey="conversion" name="Submission %" stroke="#FFA723" strokeWidth={2.5} dot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Monthly Table */}
      <SectionHeader icon={UserCheck} title="Monthly Profile Submission Conversion" />
      <DataTable
        columns={[
          { key: "month",       label: "Month",             render: (v) => fmtMonth(v) },
          { key: "signups",     label: "Sign Ups",          render: (v) => formatIndian(v) },
          { key: "kyc",         label: "Profile Submitted", render: (v) => formatIndian(v) },
          { key: "conversion",  label: "Submission %",      render: (v) => fmtPct(v) },
          { key: "not_started", label: "Not Submitted",     render: (v) => formatIndian(v) },
        ]}
        data={[...(data.monthly_comparison || [])].reverse()}
        maxHeight={420}
      />
    </div>
  );
}
