import { CreditCard } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell,
} from "recharts";
import { formatIndian } from "@/lib/format";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { useRepaymentsSummary } from "@/features/metrics/api";

const METHOD_COLORS = { upi: "#00457F", debit_card: "#EC6206", net_banking: "#2F8EE0", other: "#94a3b8" };
const METHOD_LABELS = { upi: "UPI", debit_card: "Debit Card", net_banking: "Net Banking", other: "Other" };
const BUCKET_COLORS = ["#AFD3F1", "#7FB8EA", "#54A2E5", "#2F8EE0", "#1A70BE", "#00457F"];

/**
 * "Payment mode & ticket size" tab of Collections: the two views of the old
 * Repayments page that Servicing & collections does not already show. Its
 * daily / monthly / lender-wise parts repeated Servicing & collections and the
 * period pages, so they were not carried over.
 */
export default function RepaymentModesPanel() {
  const gateway = useRepaymentsSummary();
  const data = gateway.data;

  if (gateway.isPending) return <LoadingSpinner />;
  if (gateway.isError && !data) return <ErrorState error={gateway.error} onRetry={gateway.refetch} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader icon={CreditCard} title="How customers repay (completed gateway repayments, all time)" />
        <LiveBadge lastUpdated={gateway.lastUpdated} onRefresh={gateway.refetch} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <ChartCard title="Payment Method Split" subtitle="Completed repayments by payment mode">
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={(data.payment_methods || []).map((m) => ({
                name: METHOD_LABELS[m.method] || m.method, value: m.cnt,
              }))} cx="50%" cy="50%" outerRadius={100} innerRadius={55} dataKey="value">
                {(data.payment_methods || []).map((m, i) => (
                  <Cell key={i} fill={METHOD_COLORS[m.method] || "#94a3b8"} />
                ))}
              </Pie>
              <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Ticket Size Distribution" subtitle="Completed repayments by amount range">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.ticket_buckets || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
              <Bar dataKey="cnt" name="Count" radius={[4, 4, 0, 0]}>
                {(data.ticket_buckets || []).map((_, i) => (
                  <Cell key={i} fill={BUCKET_COLORS[i] || BUCKET_COLORS[BUCKET_COLORS.length - 1]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}
