import { useSyncExternalStore } from "react";

/*
 * One money format for the whole dashboard (30-Dec-2026): lakh, crore or full
 * rupees, picked once at the top of the page and remembered. Every total goes
 * through money(). Amounts of one customer or an average stay in full rupees
 * (formatRupees), because "\u20B90.09 L" for a \u20B99,000 loan says nothing.
 */
export const MONEY_UNITS = [["lakh", "\u20B9 Lakh"], ["crore", "\u20B9 Crore"], ["full", "\u20B9 Full"]];
const DIV = { lakh: [1e5, " L"], crore: [1e7, " Cr"], full: [1, ""] };
const KEY = "rpm.money.v1";

const read = () => {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    return DIV[v] ? v : "lakh";
  } catch {
    return "lakh";
  }
};
let unit = read();
const subs = new Set();

export const moneyUnit = () => unit;
export function setMoneyUnit(v) {
  if (!DIV[v] || v === unit) return;
  unit = v;
  try {
    globalThis.localStorage?.setItem(KEY, v);
  } catch {
    /* private mode: kept for this visit */
  }
  subs.forEach((f) => f());
}
export const useMoneyUnit = () => useSyncExternalStore((f) => {
  subs.add(f);
  return () => subs.delete(f);
}, moneyUnit, moneyUnit);

const group = (n, d) => n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });

/** \u20B9 in full: 1234567 -> "\u20B912,34,567". */
export function rupees(v) {
  const n = Math.round(Number(v) || 0);
  return `${n < 0 ? "-" : ""}\u20B9${group(Math.abs(n), 0)}`;
}

/** Amounts of a lakh or more inside a sentence from the server follow the unit too. */
export const moneyText = (s) => String(s ?? "").replace(/\u20B9\s?(\d[\d,]*)(\.\d+)?(?![\d,.]|\s?(?:L|Cr)\b)/g,
  (all, n, d = "") => (Number(n.replace(/,/g, "")) >= 1e5 ? money(Number(n.replace(/,/g, "") + d)) : all));

/** \u20B9 in the chosen unit. An amount too small for it reads "<\u20B90.01 L", never 0. */
export function money(v, u = unit) {
  const n = Number(v) || 0;
  const [div, tail] = DIV[u];
  if (div === 1) return rupees(n);
  const x = Math.abs(n) / div;
  if (x > 0 && x < 0.005) return `<\u20B90.01${tail}`;
  return `${n < 0 ? "-" : ""}\u20B9${group(x, 2)}${tail}`;
}

/** Short form for a chart axis: whole numbers, so "\u20B92,400 L" fits on one line. */
export function moneyAxis(v) {
  const n = Number(v) || 0;
  const [div, tail] = DIV[unit];
  const x = Math.abs(n) / div;
  return `${n < 0 ? "-" : ""}\u20B9${group(x, x && x < 10 ? 1 : 0)}${tail}`;
}
