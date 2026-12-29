import ClassTable from "@/features/rpm/components/ClassTable";

/* One table shape serves a source, a campaign or a medium: the attribution
   endpoints all return the same columns, so Channels and Campaigns share this
   rather than keeping two copies that drift apart. Rendered on the shared
   classification table: Total row, % recomputed from the summed counts,
   sortable, Excel download. */
function attributionColumns(dimKey, dimLabel) {
  return [
    { key: dimKey, label: dimLabel, fmt: "text" },
    { key: "users", label: "Users", fmt: "int" },
    { key: "applications", label: "Applications", fmt: "int", pctOf: "users", pctLabel: "User → App" },
    { key: "disbursed", label: "Disbursals", fmt: "int", pctOf: "applications", pctLabel: "App → Disb" },
    { key: "amount", label: "Amount", fmt: "lakh" },
  ];
}

export function AttributionTable({ rows = [], dimKey, dimLabel, empty, title, subtitle, query }) {
  return (
    <ClassTable
      title={title}
      subtitle={subtitle}
      columns={attributionColumns(dimKey, dimLabel)}
      rows={rows}
      rowKey={(r) => r[dimKey]}
      empty={empty}
      loading={query?.isPending}
      error={query?.error}
      chart={{ x: dimKey, series: ["users", "applications", "disbursed"] }}
    />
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
