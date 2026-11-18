export default function StatsCard({ label, value, icon: Icon, color, iconBg, iconColor, smallText, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`card p-5 group ${
        onClick ? "cursor-pointer hover:shadow-md hover:border-primary-200 hover:-translate-y-0.5 transition-all duration-200" : ""
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className={`w-9 h-9 ${iconBg} rounded-xl flex items-center justify-center ${onClick ? "group-hover:scale-110 transition-transform duration-200" : ""}`}>
          <Icon className={`w-4.5 h-4.5 ${iconColor}`} />
        </div>
      </div>
      <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</div>
      <div className={`${smallText ? "text-sm" : "text-2xl"} font-bold mt-0.5 ${color}`}>{value}</div>
    </div>
  );
}
