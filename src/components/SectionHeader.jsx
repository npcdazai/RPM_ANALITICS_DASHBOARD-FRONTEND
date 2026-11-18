export default function SectionHeader({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2 mb-4 mt-8">
      {Icon && <Icon className="w-4 h-4 text-gray-400" />}
      <h3 className="section-title">{title}</h3>
      <div className="flex-1 h-px bg-gray-200/60 ml-3" />
    </div>
  );
}
