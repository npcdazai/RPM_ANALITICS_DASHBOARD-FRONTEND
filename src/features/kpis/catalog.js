import {
  Ban,
  Banknote,
  FileCheck,
  HandCoins,
  IndianRupee,
  Percent,
  RefreshCcw,
  Scale,
  UserPlus,
  Wallet,
  Receipt,
} from "lucide-react";
import { formatIndian, formatNumber, fmtCompact, formatCurrency } from "@/lib/format";

/*
 * Presentation of the KPIs served by /api/kpis. The backend owns the
 * definitions (app/services/kpis.py); this file only adds an icon and a card
 * theme, and keeps the order of the KPI switcher. Keys must match the backend.
 */
export const KPI_LIST = [
  { key: "signups", label: "Sign Ups", icon: UserPlus, theme: "blue" },
  { key: "profiles", label: "Profiles Created", icon: FileCheck, theme: "light-blue" },
  { key: "fees", label: "Fees Paid", icon: Receipt, theme: "orange" },
  { key: "fee_amount", label: "Fee Revenue", icon: IndianRupee, theme: "orange" },
  { key: "fee_conversion", label: "Fee Conversion", icon: Percent, theme: "amber" },
  { key: "disbursals", label: "Disbursals", icon: Banknote, theme: "brown" },
  { key: "disbursed_amount", label: "Amount Disbursed", icon: Wallet, theme: "brown" },
  { key: "avg_ticket", label: "Average Loan Size", icon: Scale, theme: "sunset" },
  { key: "repayments", label: "Repayments", icon: RefreshCcw, theme: "navy" },
  { key: "collections", label: "Amount Collected", icon: HandCoins, theme: "navy" },
  { key: "rejection_rate", label: "Rejection Rate", icon: Ban, theme: "red" },
];
export const KPI_BY_KEY = Object.fromEntries(KPI_LIST.map((k) => [k.key, k]));

/** Value formatter by unit. `exact` = full Indian grouping instead of L/Cr. */
export function fmtValue(unit, v, { exact = false } = {}) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  if (unit === "pct") return `${Number(v).toFixed(1)}%`;
  if (unit === "inr") return exact ? formatCurrency(v) : fmtCompact(Math.round(v));
  return exact ? formatNumber(Math.round(v)) : formatIndian(Math.round(v));
}

/** Change label: "+12.4%" or, for rate KPIs, "+1.2 pts". */
export function fmtChange(item, unit) {
  const v = unit === "pct" ? item?.change_pp : item?.change_pct;
  if (v === null || v === undefined) return null;
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v).toFixed(1)}${unit === "pct" ? " pts" : "%"}`;
}

/** good | bad | neutral for a change, given which direction is good. */
export function changeTone(item, unit, better = "up") {
  const v = unit === "pct" ? item?.change_pp : item?.change_pct;
  if (v === null || v === undefined || Math.abs(v) < 0.05) return "neutral";
  return (v > 0) === (better === "up") ? "good" : "bad";
}

/* green = good, amber = watch, red = bad, grey = no comparison */
export const STATUS = {
  good: { label: "On track", dot: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50", ring: "ring-emerald-200" },
  warn: { label: "Watch", dot: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50", ring: "ring-amber-200" },
  bad: { label: "Needs attention", dot: "bg-red-500", text: "text-red-700", bg: "bg-red-50", ring: "ring-red-200" },
  neutral: { label: "No comparison", dot: "bg-gray-400", text: "text-gray-600", bg: "bg-gray-50", ring: "ring-gray-200" },
};

export const TONE = {
  good: { text: "text-emerald-700", bg: "bg-emerald-50" },
  bad: { text: "text-red-700", bg: "bg-red-50" },
  neutral: { text: "text-gray-600", bg: "bg-gray-100" },
};

/* Dimensions only filled once a journey reaches a later step. */
export const LATE_DIMS = {
  region: "Region is captured at KYC.",
  employment: "Employment is captured at KYC.",
  income: "Income is captured at KYC.",
  gender: "Gender is captured at KYC.",
  lender: "A lender is assigned after the profile is submitted.",
};
export const PLACEHOLDERS = new Set(["Unknown", "Not captured", "Not assigned"]);

/** Path of a drill-down. The item goes in the query string: values such as
 *  "cready / whatsapp" contain "/", which a path segment can't carry safely. */
export function drillPath(kpi, dim, value, search) {
  const p = new URLSearchParams(search);
  p.set("item", value);
  return `/kpi/${kpi}/${dim}?${p.toString()}`;
}

/* KPIs with a live hourly feed (components/HourlyToday.jsx). */
export const HOURLY_KPIS = new Set(["signups", "fees", "fee_amount"]);

/* Series colours (validated brand blues + neutral grey for the comparison). */
export const SERIES = { current: "#1A70BE", previous: "#94A3B8", bar: "#2F8EE0" };

export const fmtDay = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
export const fmtDayLong = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
