import { fmtMonth } from "@/lib/format";

export default function MonthCard({ month, amount, count, label, isCurrent }) {
  return (
    <div className={`card p-4 transition-all duration-200 hover:shadow-md ${isCurrent ? "border-primary-500 border-2" : ""}`}>
      <div className="flex items-center gap-2">
        <span className="text-sm font-bold text-gray-900">{fmtMonth(month)}</span>
        {isCurrent && (
          <span className="text-[9px] font-bold text-primary-600 bg-primary-50 px-2 py-0.5 rounded-full">CURRENT</span>
        )}
      </div>
      <p className="text-xl font-extrabold text-gray-900 mt-1.5 tracking-tight">{amount}</p>
      <p className="text-[11px] text-gray-400">{count} {label || "transactions"}</p>
    </div>
  );
}
