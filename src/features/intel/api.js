import { useQuery } from "@tanstack/react-query";
import api from "@/lib/apiClient";
import useApiQuery from "@/hooks/useApiQuery";
import { REFRESH } from "@/config/env";
import { INTEL_PAGES_BY_KEY } from "./pages";

/**
 * Filter out undefined, empty, or disallowed query parameters for a page.
 * Strictly prevents sending undeclared parameters to backend (which returns 422).
 */
export function cleanIntelParams(pageKey, rawParams = {}) {
  const pageConfig = INTEL_PAGES_BY_KEY[pageKey];
  const allowedExtras = new Set(pageConfig?.params || []);

  const clean = {};

  // Common parameters understood by all pages:
  if (rawParams.date_from) clean.date_from = rawParams.date_from;
  if (rawParams.date_to) clean.date_to = rawParams.date_to;

  // Basis: send only if page supports basis or explicitly set
  if (rawParams.basis && (pageConfig?.showBasis || rawParams.basis !== "cohort")) {
    clean.basis = rawParams.basis;
  }

  if (rawParams.view && rawParams.view !== "channel") {
    clean.view = rawParams.view;
  }

  if (rawParams.channel && rawParams.channel !== "all") {
    clean.channel = rawParams.channel;
  }

  if (rawParams.lf && rawParams.lf !== "all") {
    clean.lf = rawParams.lf;
  }

  // Page-specific extras:
  for (const extraKey of allowedExtras) {
    const val = rawParams[extraKey];
    if (val !== undefined && val !== null && val !== "") {
      clean[extraKey] = val;
    }
  }

  return clean;
}

/**
 * Fetch a generic Intel page: /api/intel/<key>
 */
export function useIntelPage(key, params = {}, options = {}) {
  const cleanParams = cleanIntelParams(key, params);
  const path = `/intel/${key}`;
  return useApiQuery(path, {
    params: cleanParams,
    refresh: REFRESH.slow, // 5 minutes
    enabled: Boolean(key) && key !== "rules",
    // Keep the previous response on screen only while THIS page's filters
    // change; another page's data is never shown (the page shows its loader).
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey?.[0] === path ? prev : undefined),
    ...options,
  });
}

/**
 * Fetch Intel metadata: /api/intel/meta
 * Caches for 5 minutes.
 */
export function useIntelMeta() {
  return useQuery({
    queryKey: ["/intel/meta"],
    queryFn: ({ signal }) => api.get("/intel/meta", { signal }).then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Fetch commercial rules and history: /api/intel/rules
 */
export function useIntelRules(options = {}) {
  return useQuery({
    queryKey: ["/intel/rules"],
    queryFn: ({ signal }) => api.get("/intel/rules", { signal }).then((r) => r.data),
    staleTime: 0,
    ...options,
  });
}

// ── Mutations ────────────────────────────────────────────────────────────────

export async function saveTargetInputs(payload) {
  const res = await api.put("/intel/target/inputs", payload);
  return res.data;
}

export async function uploadTargetFile(formData) {
  const res = await api.post("/intel/target/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function clearTargets(month) {
  const res = await api.post("/intel/target/clear", null, {
    params: { month },
  });
  return res.data;
}

export async function saveCollectionTarget(payload) {
  const res = await api.post("/intel/collections/target", payload);
  return res.data;
}

export async function saveDefaultNpaDays(payload) {
  const res = await api.put("/intel/npa/default", payload);
  return res.data;
}

export async function uploadAllocFile(formData) {
  const res = await api.post("/intel/alloc/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function addExpense(payload) {
  const res = await api.post("/intel/expenses", payload);
  return res.data;
}

export async function deleteExpense(id) {
  const res = await api.delete(`/intel/expenses/${id}`);
  return res.data;
}

export async function saveLimits(payload) {
  const res = await api.put("/intel/limits", payload);
  return res.data;
}

export async function saveStandards(payload) {
  const res = await api.put("/intel/standards", payload);
  return res.data;
}

export async function saveRules(payload) {
  const res = await api.post("/intel/rules", payload);
  return res.data;
}

// ── Download Helpers ─────────────────────────────────────────────────────────

export function triggerBlobDownload(data, filename) {
  const blob = data instanceof Blob ? data : new Blob([data]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadTargetTemplate(month) {
  const res = await api.get("/intel/target/template", {
    params: { month },
    responseType: "blob",
  });
  triggerBlobDownload(res.data, targetTemplateName(month, res.headers?.["content-disposition"]));
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The server's file name (portal ops.target_template_csv: QM_daily_targets_Nov2026.csv);
 *  rebuilt from the month when the Content-Disposition header is not exposed by CORS. */
export function targetTemplateName(month, disposition) {
  const m = /filename="?([^";]+)"?/i.exec(disposition || "");
  if (m) return m[1];
  const [y, mm] = String(month || "").split("-");
  const i = Number(mm) - 1;
  return y && i >= 0 && i < 12 ? `QM_daily_targets_${MON[i]}${y}.csv` : "QM_daily_targets.csv";
}

export async function downloadAllocTemplate() {
  const res = await api.get("/intel/alloc/template", {
    responseType: "blob",
  });
  triggerBlobDownload(res.data, "QM_collection_allocation_format.csv");
}

export async function downloadUnmappedCases(within = 0) {
  const res = await api.get("/intel/alloc/unmapped", {
    params: { within },
    responseType: "blob",
  });
  triggerBlobDownload(res.data, `QM_unmapped_cases_within_${within}d.csv`);
}

// ── Queued Exports ───────────────────────────────────────────────────────────

export async function startPageExport(pageKey, params = {}) {
  const clean = cleanIntelParams(pageKey, params);
  const res = await api.post(`/intel/export/${pageKey}`, null, { params: clean });
  return res.data;
}

export async function startLeadsCsvExport(params = {}) {
  const clean = cleanIntelParams("leads", params);
  const res = await api.post("/intel/export/leads.csv", null, { params: clean });
  return res.data;
}

export async function getExportJobStatus(jobId) {
  const res = await api.get(`/intel/export/jobs/${jobId}`);
  return res.data;
}

/**
 * Polls export job until status is 'done' or 'failed', with 3-minute timeout.
 */
export async function pollAndDownloadExport(jobId, onProgress) {
  const maxAttempts = 90; // 90 * 2s = 180s (3 min)
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((r) => setTimeout(r, 2000));
    const job = await getExportJobStatus(jobId);

    if (onProgress) {
      onProgress(job.status);
    }

    if (job.status === "done") {
      if (!job.download_url) {
        throw new Error("Export completed but no download URL returned.");
      }
      const fileRes = await api.get(job.download_url, { responseType: "blob", timeout: 0 }); // big files: no timeout
      triggerBlobDownload(fileRes.data, job.filename || `QM_export_${jobId}.xlsx`);
      return job;
    }

    if (job.status === "failed") {
      throw new Error(job.error || "Export failed.");
    }
  }

  throw new Error("Export timed out after 3 minutes.");
}
