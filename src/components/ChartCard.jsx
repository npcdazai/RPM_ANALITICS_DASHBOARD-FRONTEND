export default function ChartCard({ title, subtitle, children }) {
  return (
    <div className="card p-5 h-full">
      {title && (
        <div className="mb-4">
          <h3 className="text-[15px] font-bold text-gray-900">{title}</h3>
          {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
      )}
      {children}
    </div>
  );
}
