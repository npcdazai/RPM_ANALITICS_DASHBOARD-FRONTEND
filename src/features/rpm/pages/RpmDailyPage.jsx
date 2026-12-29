import { useState } from "react";
import { useRpmPerfDaily } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import RpmPeriodView, { SegControl, boxCls, inputCls } from "@/features/rpm/components/RpmPeriodView";

export default function RpmDailyPage() {
  const rpmF = useRpmFilter();
  const { lender, channel } = rpmF;
  const [day, setDay] = useState("");
  const [cmp, setCmp] = useState("dod");
  const [bestBy, setBestBy] = useState("disbursed");
  const [hist, setHist] = useState("14");
  const [follow, setFollow] = useState("7");
  const [completeOnly, setCompleteOnly] = useState(true);

  const query = useRpmPerfDaily({
    day: day || undefined,
    cmp,
    best_by: cmp === "best" ? bestBy : undefined,
    hist,
    follow,
    complete_only: completeOnly,
    lender,
    channel,
  });

  const shownDay = day || query.data?.day || "";

  return (
    <RpmPeriodView
      title="Daily · DoD / WoW"
      question="What changed versus yesterday or the same weekday last week?"
      query={query}
      lender={lender}
      rpmF={rpmF}
      endpoints={["/rpm/performance/daily"]}
      completeOnly={completeOnly}
      setCompleteOnly={setCompleteOnly}
      historyTitle={`Last ${hist} days`}
      controls={
        <>
          <div className={boxCls}>
            <span className="text-xs text-gray-500 font-medium">Day</span>
            <input
              type="date"
              className={inputCls}
              value={shownDay}
              onChange={(e) => setDay(e.target.value)}
            />
          </div>
          <SegControl
            value={cmp}
            onChange={setCmp}
            options={[
              ["dod", "Previous day"],
              ["wow", "Same weekday last week"],
              ["mom", "Same date last month"],
              ["best", "Best day so far"],
            ]}
          />
          {cmp === "best" && (
            <SegControl
              value={bestBy}
              onChange={setBestBy}
              options={[
                ["disbursed", "Disbursals"],
                ["af_paid", "AF payments"],
                ["started", "Started"],
              ]}
            />
          )}
          <SegControl
            value={hist}
            onChange={setHist}
            options={[["7", "7 d"], ["14", "14 d"], ["30", "30 d"]]}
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
