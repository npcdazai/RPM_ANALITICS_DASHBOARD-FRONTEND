import { useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { loadingLabel } from "@/lib/newKeyLoading";

/*
 * Sticky banner at the top of the content while new figures load (a filter
 * or tab change). The layout also dims the page's cards, tables and charts
 * (.rpm-loading in index.css), so the old numbers read as stale; the filter
 * bars stay at full strength and clickable.
 */
export default function FilterLoadingBanner({ active, slow }) {
  const { search } = useLocation();
  if (!active) return null;
  return (
    <div className="filter-loading-banner" role="status" aria-live="polite" data-testid="filter-loading-banner">
      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      <span>{loadingLabel(search, slow)}</span>
    </div>
  );
}
