/* "Metric definitions" of the Collections MIS (same wording as the portal, QuickMoney only). */
const DEFS = [
  ["Loans due", "Number of EMIs that fall due in the month / on the date (one loan = one EMI here)."],
  ["EMI amount", "Principal + interest of those EMIs. Penal / bounce charges and assessment fee are not included."],
  ["Fully paid", "EMIs paid in full by the as-of date. Partly paid EMIs are NOT counted here."],
  ["Collected", "All money received against those EMIs by the as-of date, including partial payments."],
  ["Partly paid / partial amount", "EMIs with some payment but not the full EMI, and the amount received on them (shown with \"Show payment breakdown\")."],
  ["Not fully paid / Unpaid", "EMIs not yet paid in full (partly paid included) and the amount still due: EMI amount − collected."],
  ["% paid, % unpaid", "Collected ÷ EMI amount and Unpaid ÷ EMI amount. They always add up to 100%."],
  ["vs yesterday · recovered", "Compares the SAME dues (EMIs due up to yesterday) as of yesterday and as of the as-of date, so EMIs falling due today do not distort the change."],
  ["Recovery progress", "% unpaid of each due month / date at successive month-ends / dates. \"Cohort age\" lines every row up at the same age (M+0 = end of its due month, M+1 = next month-end…) so months can be compared fairly."],
  ["Overdue position", "Days past due (DPD) = days since the EMI due date, for EMIs not fully paid, grouped into buckets (due today, 1–7, 8–15, 16–30, 31–60, 61–74, 75+ = NPA)."],
  ["Same day comparison", "Day 1, 2, 3 … of the as-of month next to the same day of a compared month (default: the previous month; pick any earlier month with \"Compare against\"). Each month is measured at the same point: the as-of month as of the as-of date, the compared month as of the same day of that month. The totals row is month to date vs the compared month to the same day."],
  ["Month on month", "Same tab, \"Month on month\": one row per month (from the chosen month to the as-of month). Each month = EMIs due on days 1…N of that month, measured on day N of that month, where N is the as-of day. The change column compares each month with the one before it."],
  ["Fresh / repeat client", "Fresh = the borrower's first disbursed QuickMoney loan; repeat = the borrower had an earlier disbursed QuickMoney loan."],
  ["Upcoming dues this month", "Overview card: EMIs falling due from today (the real date, not the As of filter) to the end of the month of the selected range, the amount due and how much of it is still to collect (some borrowers pay in advance)."],
  ["Auto-debit results", "Every eNACH presentment on the EMI and its result (latest presentment per loan): success, failed / bounced, cancelled. The bank sends no bounce reason."],
  ["Collection timing", "Money collected against each due month / date, by days between the due date and the payment date (IST): before the due date, on it, 1–7, 8–15, 16–30, 31–60, 61–90 or 91+ days late. Sums to \"Collected\"."],
  ["Payment mode / method", "Auto-debit (eNACH), app / web payment, payment link (EasyCollect), other; and the method (UPI, card, net banking, wallet). \"Closed without payment record\" = loan closed by the lender with no payment in our records. Sums to \"Collected\"."],
  ["(count) / (₹ L)", "(count) = number of EMIs / loans; (₹ L) = rupees in lakhs, 2 decimals; (%) = percentage; ▲ / ▼ = up / down (for % changes: percentage points)."],
  ["NPA", "An EMI unpaid 75+ days past its due date."],
  ["NPA paid to lender in month", "Calculated: the payable (EMI − collected) of EMIs that crossed 75 DPD in the settlement cycle closing on the 5th of that month."],
  ["NPA already paid", "Entered by the collections team (per lender). Every change is kept in the edit history."],
  ["NPA recovery in month", "Money collected in the month on loans that were already NPA (already settled with the lender)."],
  ["Payable", "EMI amount − collected for EMIs turning NPA in the cycle. Settlement cycle runs 6th → 5th. No FLDG cap is applied."],
];

export default function Definitions() {
  return (
    <details className="card px-5 py-3">
      <summary className="cursor-pointer text-sm font-bold text-gray-800">Metric definitions</summary>
      <dl className="grid grid-cols-1 md:grid-cols-[minmax(170px,260px)_1fr] gap-x-6 gap-y-2 mt-3 mb-1 text-sm">
        {DEFS.map(([t, d]) => (
          <div key={t} className="contents">
            <dt className="font-semibold text-gray-800">{t}</dt>
            <dd className="text-gray-500">{d}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
