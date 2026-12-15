import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";

/** Spinner on the first load, error card on failure, faded content while refetching. */
export default function Loader({ q, children }) {
  if (q.error && q.data.some((d) => d === undefined)) {
    return <ErrorState error={q.error} title="Could not load the collections data" onRetry={q.refetch} />;
  }
  if (q.data.some((d) => d === undefined)) return <LoadingSpinner />;
  return <div className={`space-y-5 transition-opacity ${q.isFetching ? "opacity-70" : ""}`}>{children(q.data)}</div>;
}
