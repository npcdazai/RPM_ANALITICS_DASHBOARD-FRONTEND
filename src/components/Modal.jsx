import { useEffect } from "react";
import { X } from "lucide-react";

/**
 * Minimal modal. Replaces window.prompt / window.confirm across the app
 * so the input UX matches the rest of the dashboard (toasts + inline forms
 * + Tailwind styling).
 *
 * Props:
 *   - open:        boolean
 *   - title:       string
 *   - onClose:     () => void       closes on backdrop click, X button, Esc
 *   - size:        "sm" | "md" | "lg"   default "sm"
 *   - children:    body
 *   - footer:      optional node (buttons)
 */
export default function Modal({ open, title, onClose, size = "sm", children, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: "max-w-sm",
    md: "max-w-lg",
    lg: "max-w-3xl",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      onClick={onClose}
    >
      <div
        className={`w-full ${widths[size] ?? widths.sm} bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-100 bg-gray-50">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
