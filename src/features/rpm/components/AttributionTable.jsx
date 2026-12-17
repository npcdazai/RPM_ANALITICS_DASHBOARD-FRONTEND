import { formatIndian, fmtCompact } from "@/lib/format";

/* One table shape serves a source, a campaign or a medium: the attribution
   endpoints all return the same columns, so Channels and Campaigns share this
   rather than keeping two copies that drift apart. */
export function AttributionTable({ rows = [], dimKey, dimLabel, empty }) {
  if (!rows.length) return <div className="text-sm text-gray-500 px-1 py-3">{empty}</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-500 border-b border-gray-200">
            <th className="py-2 pr-4 font-medium">{dimLabel}</th>
            <th className="py-2 pr-4 font-medium text-right">Users</th>
            <th className="py-2 pr-4 font-medium text-right">Applications</th>
            <th className="py-2 pr-4 font-medium text-right">User → App</th>
            <th className="py-2 pr-4 font-medium text-right">Disbursals</th>
            <th className="py-2 pr-4 font-medium text-right">App → Disb</th>
            <th className="py-2 pr-4 font-medium text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[dimKey]} className="border-b border-gray-100">
              <td className="py-2 pr-4 max-w-[220px] truncate" title={r[dimKey]}>{r[dimKey]}</td>
              <td className="py-2 pr-4 text-right">{formatIndian(r.users)}</td>
              <td className="py-2 pr-4 text-right">{formatIndian(r.applications)}</td>
              <td className="py-2 pr-4 text-right">{r.user_to_application_pct ?? 0}%</td>
              <td className="py-2 pr-4 text-right">{formatIndian(r.disbursed)}</td>
              <td className="py-2 pr-4 text-right">{r.application_to_disbursal_pct ?? 0}%</td>
              <td className="py-2 pr-4 text-right">{fmtCompact(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* The same caveat applies wherever attribution is shown, so it lives once. */
export function AttributionNote() {
  return (
    <p className="text-xs text-gray-500 leading-relaxed">
      A visitor is attributed from the UTM captured on their workflow, joined through to the
      customer&apos;s loans on <code className="mx-1">application_id</code>. Only loans applied
      for <strong>after</strong> the visitor arrived count towards a source — without that, every
      loan the customer ever took would be credited to whichever source last brought them back.
      Dates filter on arrival, so a recent period keeps maturing as its visitors go on to borrow.
      Amounts are completed disbursals only.
    </p>
  );
}
