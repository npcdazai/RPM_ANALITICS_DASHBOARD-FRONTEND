/* "NPA already paid" ledger helpers (Collections MIS · NPA & FLDG tab). */

export const EDIT_PERMISSION = "dash.collections_mis.edit";

/** Latest "NPA already paid" for a settlement month (YYYY-MM) and lender. */
export function paidBefore(ledger, month, lender) {
  const hit = (ledger || []).filter((x) => String(x.month).slice(0, 7) === month && x.lender === lender).pop();
  return hit ? hit.val : 0;
}

