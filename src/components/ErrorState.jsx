import { AlertCircle, RotateCcw } from "lucide-react";
import { getErrorMessage } from "@/lib/apiClient";

/**
 * Failed request or render. Replaces the old behaviour where a failed load left
 * a spinner on screen forever. Styling matches the existing cards and buttons.
 */
export default function ErrorState({ error, title = "Couldn't load this data", onRetry, compact = false }) {
  return (
    <div role="alert" className={`card flex flex-col items-center text-center ${compact ? "p-6" : "p-12"}`}>
      <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
        <AlertCircle className="w-5 h-5 text-red-500" />
      </div>
      <p className="mt-3 text-sm font-bold text-gray-900">{title}</p>
      {error && <p className="mt-1 text-sm text-gray-500 max-w-md">{getErrorMessage(error)}</p>}
      {onRetry && (
        <button
          onClick={() => onRetry()}
          className="mt-4 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Try again
        </button>
      )}
    </div>
  );
}
