import { formatIndian, fmtCompact } from "@/lib/format";
import { useRpmRejectionTrend, useRpmTodayFeesHourly } from "@/features/rpm/api";
import { daysBefore, isoToday } from "@/features/rpm/lib/dates";
import { feesPace, rejectionPace, signedPct } from "@/features/rpm/lib/livePace";

/*
 * Live today → "Pace against yesterday" (gap batch 3, round 2).
 * Fees: today so far vs yesterday up to the same hour (/today/fees-hourly).
 * Rejection rate: today's applications vs yesterday's (/rejections/trend).
 * Each tile fails soft to "–" when its endpoint is missing.
 */
function Tile({ label, value, sub, tone = "text-gray-900", testId }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm" data-testid={testId}>
      <p className="text-[11px] font-semibold tracking-wide text-gray-500">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${tone}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
    </div>
  );
}

const toneFor = (v, higherIsGood = true) => {
  if (v === null || v === undefined || v === 0) return "text-gray-900";
  return (v > 0) === higherIsGood ? "text-emerald-700" : "text-red-700";
};

export default function LivePaceStrip() {
  const today = isoToday();
  const yday = daysBefore(today, 1);
  const feesQ = useRpmTodayFeesHourly();
  const rejQ = useRpmRejectionTrend({ dateFrom: yday, dateTo: today });

  const fp = feesQ.data ? feesPace(feesQ.data) : null;
  const rp = rejQ.data ? rejectionPace(rejQ.data, today, yday) : null;
  const hour = fp?.as_of_hour;
  const byHour = hour !== null && hour !== undefined ? `to ${String(hour).padStart(2, "0")}:59` : "to this hour";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <Tile testId="pace-fees" label="FEES PAID VS YESTERDAY"
        value={fp ? signedPct(fp.count_change) : "–"} tone={toneFor(fp?.count_change)}
        sub={fp ? `${formatIndian(fp.count)} today vs ${formatIndian(fp.count_y)} yesterday ${byHour}` : "Not available yet"} />
      <Tile label="FEE AMOUNT VS YESTERDAY"
        value={fp ? signedPct(fp.amount_change) : "–"} tone={toneFor(fp?.amount_change)}
        sub={fp ? `${fmtCompact(fp.amount)} vs ${fmtCompact(fp.amount_y)} ${byHour}` : "Not available yet"} />
      <Tile label="AVERAGE FEE"
        value={fp?.avg_fee != null ? `₹${formatIndian(Math.round(fp.avg_fee))}` : "–"}
        sub={fp ? `Yesterday's whole day: ${formatIndian(fp.yesterday_total)} fees` : "Not available yet"} />
      <Tile testId="pace-rejection" label="LOANS REFUSED BY LENDER TODAY"
        value={rp?.today?.pct != null ? `${Number(rp.today.pct).toFixed(1)}%` : "–"}
        tone={toneFor(rp?.change_pp, false)}
        sub={rp?.today
          ? `${formatIndian(rp.today.rejected)} of ${formatIndian(rp.today.applications)} loans sent to a lender · ${signedPct(rp.change_pp, " pp")} vs yesterday (${rp.yesterday?.pct ?? "–"}%)`
          : rejQ.isPending ? "Loading…" : "No applications yet today"} />
    </div>
  );
}
