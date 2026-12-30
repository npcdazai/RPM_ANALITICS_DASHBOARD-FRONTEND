import { MONEY_UNITS, setMoneyUnit, useMoneyUnit } from "@/lib/moneyUnit";

/** Lakh | Crore | Full: how every total on the dashboard is written. */
export default function MoneySwitch() {
  const unit = useMoneyUnit();
  return (
    <div className="mb-3 flex items-center justify-end gap-2" data-testid="money-switch">
      <span className="text-xs text-gray-500">Amounts in</span>
      <div role="radiogroup" aria-label="Amounts in" className="flex rounded-lg bg-white p-0.5 border border-gray-200">
        {MONEY_UNITS.map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={unit === k} onClick={() => setMoneyUnit(k)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
              unit === k ? "bg-primary-600 text-white" : "text-gray-600 hover:bg-gray-100"}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
