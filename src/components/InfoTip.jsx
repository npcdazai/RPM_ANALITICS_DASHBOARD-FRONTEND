import { Info } from "lucide-react";

/** A small "i": the explanation shows on hover or keyboard focus, so pages stay short. */
export default function InfoTip({ children, side = "left" }) {
  if (!children) return null;
  return (
    <span className="group relative inline-flex align-middle">
      <button type="button" aria-label="How this is counted" className="text-gray-400 hover:text-primary-700 focus:text-primary-700 focus:outline-none">
        <Info className="h-4 w-4" />
      </button>
      <span role="tooltip" className={`pointer-events-none invisible absolute top-6 z-40 w-72 rounded-lg bg-gray-900 px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-white opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${
        side === "right" ? "right-0" : "left-0"}`}>
        {children}
      </span>
    </span>
  );
}
