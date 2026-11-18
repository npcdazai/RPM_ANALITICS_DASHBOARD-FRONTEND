import { RefreshCw } from "lucide-react";

export default function LiveBadge({ lastUpdated, onRefresh }) {
  const time = lastUpdated
    ? lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : "--:--:--";

  return (
    <div className="flex items-center gap-3 text-xs text-gray-400">
      <span className="flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
        LIVE
      </span>
      <span>Updated {time}</span>
      <span className="text-gray-300">|</span>
      <span className="text-gray-300">Auto-refresh 30s</span>
      {onRefresh && (
        <button
          onClick={onRefresh}
          className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
          title="Refresh now"
        >
          <RefreshCw size={13} />
        </button>
      )}
    </div>
  );
}
