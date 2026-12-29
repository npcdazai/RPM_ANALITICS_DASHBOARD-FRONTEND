import { useState } from "react";
import { useRpmPerfMonthly } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import RpmPeriodView, { SegControl, boxCls, inputCls } from "@/features/rpm/components/RpmPeriodView";

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export default function RpmMonthlyPage() {
  const rpmF = useRpmFilter();
  const { lender, channel } = rpmF;
  const [month, setMonth] = useState(thisMonth);
  const [mode, setMode] = useState("matched");
  const [follow, setFollow] = useState("7");
  const [completeOnly, setCompleteOnly] = useState(true);

  const query = useRpmPerfMonthly({
    month,
    mode,
    follow,
    complete_only: completeOnly,
    lender,
    channel,
  });

  return (
    <RpmPeriodView
      title="Monthly · MoM"
      question="What changed month on month, on matched days?"
      query={query}
      lender={lender}
      rpmF={rpmF}
      endpoints={["/rpm/performance/monthly"]}
      completeOnly={completeOnly}
      setCompleteOnly={setCompleteOnly}
      historyTitle="Last 12 months"
      controls={
        <>
          <div className={boxCls}>
            <span className="text-xs text-gray-500 font-medium">Month</span>
            <input
              type="month"
              className={inputCls}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
          <SegControl
            value={mode}
            onChange={setMode}
            options={[["matched", "Matched days (MTD)"], ["full", "Full months"]]}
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
