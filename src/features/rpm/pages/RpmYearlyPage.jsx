import { useState } from "react";
import { useRpmPerfYearly } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import RpmPeriodView, { SegControl, boxCls, inputCls } from "@/features/rpm/components/RpmPeriodView";

export default function RpmYearlyPage() {
  const curY = new Date().getFullYear();
  const rpmF = useRpmFilter();
  const { lender, channel } = rpmF;
  const [yearType, setYearType] = useState("fy");
  const [year, setYear] = useState("");
  const [mode, setMode] = useState("ytd");
  const [completeOnly, setCompleteOnly] = useState(true);

  const query = useRpmPerfYearly({
    year_type: yearType,
    year: year || undefined,
    mode,
    complete_only: completeOnly,
    lender,
    channel,
  });

  return (
    <RpmPeriodView
      title="Yearly · YoY"
      question="How is the year (calendar or April–March) going?"
      query={query}
      lender={lender}
      rpmF={rpmF}
      endpoints={["/rpm/performance/yearly"]}
      completeOnly={completeOnly}
      setCompleteOnly={setCompleteOnly}
      historyTitle="Months in selected year"
      controls={
        <>
          <SegControl
            value={yearType}
            onChange={setYearType}
            options={[["fy", "Financial year (Apr–Mar)"], ["cy", "Calendar year"]]}
          />
          <div className={boxCls}>
            <span className="text-xs text-gray-500 font-medium">Year starting</span>
            <select
              className={`${inputCls} cursor-pointer`}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              <option value="">Current</option>
              {[curY, curY - 1].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <SegControl
            value={mode}
            onChange={setMode}
            options={[["ytd", "Year to date"], ["full", "Full years"]]}
          />
        </>
      }
    />
  );
}
