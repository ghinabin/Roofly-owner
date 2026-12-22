// Rent logic, ported from the Roofly prototype.
// Rent and fixed monthly charges are NOT stored: they are worked out from the tenant's terms
// (rent, due day, move-in date, rent changes). Only payments, electricity, adjustments and
// move-out deductions are stored as ledger entries. This keeps the database free of duplicates.
import { BSDate, D, mi, mLen, cmpD, dayNum, fromKey, monthName, Lang } from "./bs";

export type Charge = { name: string; a: number };
export type RentChange = { amount: number; from_month: number };
export type Tenant = {
  id: string;
  unit_id: string;
  name: string;
  phone: string;
  lang: Lang;
  due: string; // "1".."28" or "L" (last day)
  start_on: string; // BS "YYYY-MM-DD"
  notice_days: number;
  deposit: number;
  rate: number; // electricity Rs per unit, 0 = no meter
  opening_reading: number | null;
  charges: Charge[];
  ended_on: string | null;
  charged_to: number | null; // last month index charged, set at move-out
  rent_changes: RentChange[];
  created_at?: string;
};
export type EntryKind = "pay" | "elec" | "adj" | "ded";
export type Method = "cash" | "esewa" | "khalti" | "bank" | "adv" | "dep";
export type Entry = {
  id: string;
  tenant_id: string;
  kind: EntryKind;
  amount: number; // pay: money received; others: amount charged (adj may be negative = credit)
  period: number | null; // month index the charge belongs to
  on_date: string; // BS date
  method: Method | null;
  receipt_no: string | null;
  note: string | null;
  deleted_at: string | null;
  created_by_name: string | null;
  created_at?: string;
};
export type Line = { kind: "rent" | "chg" | EntryKind; amount: number; period: number | null; date: BSDate; name?: string; entry?: Entry };

export function dueDate(x: Pick<Tenant, "due">, m: number): BSDate {
  const len = mLen(m);
  return D(m, x.due === "L" ? len : Math.min(Number(x.due), len));
}
export function rentAt(x: Tenant, m: number): number {
  const ch = [...x.rent_changes].sort((a, b) => a.from_month - b.from_month);
  let a = ch[0]?.amount ?? 0;
  for (const h of ch) if (h.from_month <= m) a = h.amount;
  return a;
}
export const perMonth = (x: Tenant, m: number) => rentAt(x, m) + x.charges.reduce((s, c) => s + c.a, 0);

/** Rent and fixed charges that have fallen due up to today. */
export function autoCharges(x: Tenant, today: BSDate): Line[] {
  const start = fromKey(x.start_on)!;
  const out: Line[] = [];
  for (let m = mi(start); m <= mi(today); m++) {
    if (x.charged_to != null && m > x.charged_to) break;
    let d = dueDate(x, m);
    if (m === mi(start)) {
      if (cmpD(start, today) > 0) continue;
      d = start;
    } else if (cmpD(d, today) > 0) continue;
    out.push({ kind: "rent", amount: rentAt(x, m), period: m, date: d });
    for (const c of x.charges) out.push({ kind: "chg", amount: c.a, period: m, date: d, name: c.name });
  }
  return out;
}
export const live = (es: Entry[]) => es.filter((e) => !e.deleted_at);

export function lines(x: Tenant, es: Entry[], today: BSDate): Line[] {
  const stored: Line[] = live(es).map((e) => ({ kind: e.kind, amount: e.amount, period: e.period, date: fromKey(e.on_date)!, entry: e }));
  return [...autoCharges(x, today), ...stored].sort((a, b) => cmpD(a.date, b.date));
}
export function bal(x: Tenant, es: Entry[], today: BSDate): number {
  let b = 0;
  for (const l of lines(x, es, today)) b += l.kind === "pay" ? -l.amount : l.amount;
  return b;
}
export const hasRent = (x: Tenant, m: number, today: BSDate) => autoCharges(x, today).some((l) => l.kind === "rent" && l.period === m);

/** Date of the oldest charge not yet covered by payments (first in, first out). */
export function oldestDue(x: Tenant, es: Entry[], today: BSDate): BSDate | null {
  const ls = lines(x, es, today);
  let paid = ls.filter((l) => l.kind === "pay").reduce((s, l) => s + l.amount, 0);
  for (const c of ls.filter((l) => l.kind !== "pay")) {
    if (paid >= c.amount) { paid -= c.amount; continue; }
    return c.date;
  }
  return null;
}
export function lateDays(x: Tenant, es: Entry[], today: BSDate): number {
  const d = oldestDue(x, es, today);
  return d ? Math.max(0, dayNum(today) - dayNum(d)) : 0;
}
/** Last day of the month the tenant's credit covers, if they have paid ahead. */
export function paidTo(x: Tenant, es: Entry[], today: BSDate): BSDate | null {
  const b = bal(x, es, today);
  if (b >= 0) return null;
  let cr = -b;
  let m = hasRent(x, mi(today), today) ? mi(today) + 1 : mi(today);
  const m0 = m;
  for (let i = 0; i < 36 && cr >= perMonth(x, m); i++) { cr -= perMonth(x, m); m++; }
  return m > m0 ? D(m - 1, mLen(m - 1)) : null;
}
export type NextDue = { a: number; d: BSDate | null; now: boolean; part?: boolean; m?: number };
export function nextDue(x: Tenant, es: Entry[], today: BSDate): NextDue | null {
  if (x.ended_on) return null;
  const b = bal(x, es, today);
  if (b > 0) return { a: b, d: oldestDue(x, es, today), now: true };
  let cr = -b;
  let m = hasRent(x, mi(today), today) ? mi(today) + 1 : mi(today);
  for (let i = 0; i < 36; i++) {
    const p = perMonth(x, m);
    if (cr < p) return { a: p - cr, d: dueDate(x, m), m, now: false, part: cr > 0 };
    cr -= p; m++;
  }
  return null;
}
/** What a payment does, given the balance after it (negative = credit). */
export function coverInfo(x: Tenant, after: number, today: BSDate, lang: Lang): { key: string; v: Record<string, string | number> } {
  const rs = (n: number) => fmtRs(n);
  if (after > 0) return { key: "hintOwe", v: { a: rs(after) } };
  if (after === 0) return { key: "hintClear", v: {} };
  let cr = -after;
  let m = hasRent(x, mi(today), today) ? mi(today) + 1 : mi(today);
  let months = 0;
  while (cr >= perMonth(x, m) && months < 36) { cr -= perMonth(x, m); m++; months++; }
  if (months === 0) return { key: "hintExtra", v: { a: rs(-after), m: monthName(m, lang) } };
  return { key: cr > 0 ? "hintCoverPlus" : "hintCover", v: { m: monthName(m - 1, lang), a: rs(cr) } };
}
export const fmtRs = (n: number) => "Rs " + Math.round(Math.abs(n)).toLocaleString("en-IN");
export const initials = (n: string) => String(n).trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
