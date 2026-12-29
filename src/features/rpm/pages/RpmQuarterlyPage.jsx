import { useMemo, useState } from "react";
import { buildFyQuarters } from "@/features/intel/lib/quarters";
import { useRpmPerfQuarterly } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import RpmPeriodView, { SegControl, boxCls, inputCls } from "@/features/rpm/components/RpmPeriodView";

export default function RpmQuarterlyPage() {
  const quarters = useMemo(() => buildFyQuarters(), []);
  const rpmF = useRpmFilter();
  const { lender, channel } = rpmF;
  const [quarter, setQuarter] = useState(quarters[0]?.value || "");
  const [mode, setMode] = useState("matched");
  const [follow, setFollow] = useState("7");
  const [completeOnly, setCompleteOnly] = useState(true);

  const query = useRpmPerfQuarterly({
    quarter,
    mode,
    follow,
    complete_only: completeOnly,
    lender,
    channel,
  });

  return (
    <RpmPeriodView
      title="Quarterly · QoQ"
      question="How does this quarter compare with the previous quarter?"
      query={query}
      lender={lender}
      rpmF={rpmF}
      endpoints={["/rpm/performance/quarterly"]}
      completeOnly={completeOnly}
      setCompleteOnly={setCompleteOnly}
      historyTitle="Quarterly trend"
      controls={
        <>
          <div className={boxCls}>
            <span className="text-xs text-gray-500 font-medium">Quarter</span>
            <select
              className={`${inputCls} cursor-pointer`}
              value={quarter}
              onChange={(e) => setQuarter(e.target.value)}
            >
              {quarters.map((q) => <option key={q.value} value={q.value}>{q.label}</option>)}
            </select>
          </div>
          <SegControl
            value={mode}
            onChange={setMode}
            options={[["matched", "Matched days (QTD)"], ["full", "Full quarters"]]}
          />
          <SegControl
            value={follow}
            onChange={setFollow}
            options={[["7", "7 d follow-up"], ["30", "30 d follow-up"]]}
          />
        </>
      }
    />
  );
}
