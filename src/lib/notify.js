import toast from "react-hot-toast";
import { getErrorMessage } from "@/lib/apiClient";

/**
 * Show an API error as a toast. The toast id is the message, so the same
 * error raised twice (e.g. a retry and a manual click) shows ONE toast
 * instead of a stack. A cancelled request (superseded on purpose) shows none.
 *
 *   notifyError(err)                       // message from the API error
 *   notifyError(err, "Export failed.")     // fallback when the API sent none
 *   notifyError("Choose a file first.")    // plain message
 */
export function notifyError(errOrMessage, fallback) {
  if (errOrMessage?.code === "ERR_CANCELED") return null;
  const message = typeof errOrMessage === "string" ? errOrMessage : getErrorMessage(errOrMessage, fallback);
  return toast.error(message, { id: `error:${message}` });
}

export function notifySuccess(message) {
  return toast.success(message, { id: `ok:${message}` });
}
