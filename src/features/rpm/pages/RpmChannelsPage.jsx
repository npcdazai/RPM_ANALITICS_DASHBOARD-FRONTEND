import { ReportPage } from "@/features/rpm/components/ReportPage";
import { AttributionTable, AttributionNote } from "@/features/rpm/components/AttributionTable";
import ChartCard from "@/components/ChartCard";
import { useRpmMediumPerformance } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { TagQualityTable } from "@/features/rpm/components/InsightTables";

/** The tags on the links people came through. Channels themselves are on the first tab. */
export default function RpmChannelsPage() {
  const rpmF = useRpmFilter();
  const q = useRpmMediumPerformance(rpmF.filter);
  return (
    <ReportPage title="Mediums and tags" q={q} rpmF={rpmF} endpoints={["/rpm/sources/medium"]}
      intro="Which medium tag the links carried, and which links have a missing or placeholder tag. Counts journeys started, not sign-ups.">
      <AttributionTable title="By medium" subtitle="Spellings of the same medium are joined"
        rows={q.data || []} dimKey="medium" dimLabel="Medium" empty="No medium tags in this range." />
      <TagQualityTable filter={rpmF.filter} />
      <ChartCard title="How this is counted" subtitle="">
        <AttributionNote />
      </ChartCard>
    </ReportPage>
  );
}
