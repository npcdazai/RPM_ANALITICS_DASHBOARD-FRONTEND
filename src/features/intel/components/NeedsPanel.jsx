import { Lightbulb } from "lucide-react";

/** "What's needed on this page" (portal renderNeeds, intel.html:390). */
export default function NeedsPanel({ needs }) {
  if (!needs?.length) return null;
  return (
    <div className="card p-4 border-amber-200 bg-amber-50/40">
      <div className="flex items-center gap-2 mb-2">
        <Lightbulb className="w-4 h-4 text-amber-600" />
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">What's needed on this page</p>
      </div>
      <div className="space-y-1.5">
        {needs.map((n, i) => (
          <div key={i} className="grid sm:grid-cols-[220px_1fr_1fr] gap-x-4 gap-y-0.5 text-sm">
            <b className="text-gray-800">{n.item}</b>
            <span className="text-gray-600">{n.why}</span>
            <span className="text-gray-500">→ {n.how}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
