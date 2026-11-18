export default function TimeCard({ label, period, amount, stats, colorScheme }) {
  const schemes = {
    navy: { bg: "bg-gradient-to-br from-primary-100/80 to-white", border: "border-primary-200", iconBg: "bg-primary-200", badge: "text-primary-800", dot: "bg-primary-700" },
    blue: { bg: "bg-gradient-to-br from-primary-50/80 to-white", border: "border-primary-100", iconBg: "bg-primary-100", badge: "text-primary-600", dot: "bg-primary-500" },
    orange: { bg: "bg-gradient-to-br from-accent-50/80 to-white", border: "border-accent-100", iconBg: "bg-accent-100", badge: "text-accent-700", dot: "bg-accent-600" },
  };
  const s = schemes[colorScheme] || schemes.blue;

  return (
    <div className={`card ${s.bg} border ${s.border} p-5 transition-all duration-200 hover:shadow-md`}>
      <div className="flex items-center gap-2.5 mb-4">
        <div className={`w-2 h-2 rounded-full ${s.dot}`} />
        <span className={`text-xs font-bold uppercase tracking-wider ${s.badge}`}>{label}</span>
      </div>
      {period && <p className="text-[11px] text-gray-400 mb-1">{period}</p>}
      <p className="text-3xl font-extrabold text-gray-900 tracking-tight">{amount}</p>
      {stats && (
        <div className="flex gap-4 mt-3">
          {stats.map((st, i) => (
            <div key={i} className="text-xs text-gray-500">
              <span className="font-semibold text-gray-700">{st.value}</span> {st.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
