import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/apiClient";
import {
  startPageExport,
  startLeadsCsvExport,
  pollAndDownloadExport,
} from "../api";

export default function ExportButton({ pageKey, params, isLeadsCsv = false }) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  const handleExport = async () => {
    if (loading) return;
    setLoading(true);
    setStatus("Queueing…");

    try {
      const enqueueRes = isLeadsCsv
        ? await startLeadsCsvExport(params)
        : await startPageExport(pageKey, params);

      const jobId = enqueueRes?.job_id;
      if (!jobId) {
        throw new Error("Failed to queue export job.");
      }

      setStatus("Processing…");
      await pollAndDownloadExport(jobId, (st) => {
        setStatus(st === "running" ? "Building file…" : "Queued…");
      });

      toast.success("Download started ✓");
    } catch (err) {
      if (err?.response?.status === 503) {
        toast.error("Export queue unavailable");
      } else if (err?.response?.status === 403) {
        toast.error("No permission to export");
      } else {
        toast.error(getErrorMessage(err, "Export failed. Please try again."));
      }
    } finally {
      setLoading(false);
      setStatus("");
    }
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={loading}
      className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold shadow-sm transition-all border ${
        loading
          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed"
          : "bg-white text-gray-700 hover:bg-gray-50 border-gray-200 hover:border-gray-300"
      }`}
      title={isLeadsCsv ? "Export all matching lead rows as CSV" : "Download page data as Excel"}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary-600" />
      ) : (
        <Download className="w-3.5 h-3.5 text-gray-500" />
      )}
      <span>
        {loading
          ? status || "Exporting…"
          : isLeadsCsv
            ? "Export CSV (all matching)"
            : "Download page (Excel)"}
      </span>
    </button>
  );
}
