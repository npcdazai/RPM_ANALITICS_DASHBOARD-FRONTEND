import {
  Activity, AlertTriangle, Banknote, Clock, FileCheck, Gauge, Handshake, Hash, Hourglass, IndianRupee,
  Layers, Megaphone, Percent, Receipt, Repeat, Send, ShieldCheck, Target, Ticket, UserPlus, Users, Wallet,
  XCircle,
} from "lucide-react";

/*
 * Icon + theme for an intel KPI, chosen from its label (the API sends only
 * label / value / fmt / note). Data mapping for the shared KPICard: the card
 * owns the design, this only decides which icon and colour family a metric
 * belongs to. First matching rule wins; order matters (specific before broad).
 *
 * Colour families follow the Overview reference: sign-ups blue, conversion
 * light blue, fees orange, disbursals brown; collections green, NPA/rejections
 * red, costs amber, campaigns purple, limits/allocation navy.
 */
const RULES = [
  [/recovered|collected \(to date\)|collection %|repaid|paid on or before/i, ShieldCheck, "green"],
  [/cases needing collection/i, Hourglass, "amber"],
  [/utilised|limit|allocat|unmapped/i, Layers, "navy"],
  [/npa|overdue/i, AlertTriangle, "red"],
  [/reject|down\b|degraded/i, XCircle, "red"],
  [/campaign|whatsapp|cost per click|strongest fit|channel fit/i, Megaphone, "purple"],
  [/partner/i, Handshake, "orange"],
  [/commission|contribution|net revenue|revenue/i, Wallet, "orange"],
  [/gst|expense|cost per application|manual/i, Receipt, "amber"],
  [/pace|needed per|projected/i, Gauge, "navy"],
  [/median|avg days|date\b|within \d+ days/i, Clock, "navy"],
  [/expected/i, Target, "navy"],
  [/available for disbursal|payable to lenders|book not yet due|loans due/i, Layers, "navy"],
  [/lender apis|calls in period/i, Activity, "navy"],
  [/in progress|most waiting/i, Hourglass, "navy"],
  [/sent to lenders|sent →/i, Send, "light-blue"],
  [/→|%/, Percent, "light-blue"],
  [/repeat|again|took a loan/i, Repeat, "brown"],
  [/\bats\b|ticket/i, Ticket, "brown"],
  [/disburs|loans? /i, Banknote, "brown"],
  [/\baf\b|fee|₹/i, IndianRupee, "orange"],
  [/signup|lead|journeys/i, UserPlus, "blue"],
  [/application|profile/i, FileCheck, "light-blue"],
  [/customer|users|active/i, Users, "blue"],
];

const BY_FORMAT = {
  inr: [IndianRupee, "orange"],
  pct: [Percent, "light-blue"],
};

/** { icon, theme } for an intel KPI `{label, fmt}`. Never throws. */
export function kpiVisual(kpi) {
  const label = String(kpi?.label ?? "");
  for (const [re, icon, theme] of RULES) {
    if (re.test(label)) return { icon, theme };
  }
  const [icon, theme] = BY_FORMAT[kpi?.fmt] || [Hash, "navy"];
  return { icon, theme };
}
