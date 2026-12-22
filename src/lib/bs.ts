// Bikram Sambat (BS) calendar helpers.
// A month is stored as an absolute index: mi = year * 12 + (month - 1).
// A date is stored in the database as text "YYYY-MM-DD" (BS).
import NepaliDate from "nepali-date-converter";

export type BSDate = { y: number; m: number; d: number }; // m is 1-12
export type Lang = "en" | "ne";
export type Cal = "bs" | "ad";

const MN: Record<Lang, string[]> = {
  en: ["Baisakh", "Jestha", "Asar", "Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"],
  ne: ["बैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मंसिर", "पुस", "माघ", "फागुन", "चैत"],
};
const ADM: Record<Lang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ne: ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"],
};

export const mi = (d: BSDate) => d.y * 12 + (d.m - 1);
export const yOf = (m: number) => Math.floor(m / 12);
export const moOf = (m: number) => ((m % 12) + 12) % 12; // 0-11

const lenCache = new Map<number, number>();
const utcDay = (j: Date) => Date.UTC(j.getFullYear(), j.getMonth(), j.getDate());
function jsOf(y: number, m0: number, d: number) {
  return new NepaliDate(y, m0, d).toJsDate();
}
/** Number of days in absolute month index m. */
export function mLen(m: number): number {
  const c = lenCache.get(m);
  if (c) return c;
  const a = utcDay(jsOf(yOf(m), moOf(m), 1));
  const b = utcDay(jsOf(yOf(m + 1), moOf(m + 1), 1));
  const n = Math.round((b - a) / 864e5);
  lenCache.set(m, n);
  return n;
}
export const D = (m: number, d: number): BSDate => ({ y: yOf(m), m: moOf(m) + 1, d });

/** Days since 1 Baisakh 2000 BS (only used for ordering and differences). */
export function dayNum(d: BSDate): number {
  return Math.round(utcDay(jsOf(d.y, d.m - 1, d.d)) / 864e5);
}
export function fromDayNum(n: number): BSDate {
  const nd = new NepaliDate(new Date(n * 864e5 + 12 * 3600e3)); // midday avoids zone edges
  return { y: nd.getYear(), m: nd.getMonth() + 1, d: nd.getDate() };
}
export const cmpD = (a: BSDate, b: BSDate) => dayNum(a) - dayNum(b);
export const addDays = (d: BSDate, n: number) => fromDayNum(dayNum(d) + n);

/** Today's date in Nepal, whatever the device's time zone. */
export function todayBS(now = new Date()): BSDate {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [Y, M, Dd] = parts.split("-").map(Number);
  const nd = new NepaliDate(new Date(Y, M - 1, Dd, 12));
  return { y: nd.getYear(), m: nd.getMonth() + 1, d: nd.getDate() };
}

export const toKey = (d: BSDate) => `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
export function fromKey(s: string | null | undefined): BSDate | null {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}
export function adOf(d: BSDate): Date {
  return jsOf(d.y, d.m - 1, d.d);
}
export const monthName = (m: number, lang: Lang) => MN[lang][moOf(m)];

export function fd(d: BSDate | null, lang: Lang, cal: Cal, today: BSDate): string {
  if (!d) return "";
  if (cal === "ad") {
    const a = adOf(d);
    return `${a.getDate()} ${ADM[lang][a.getMonth()]}${d.y !== today.y ? " " + a.getFullYear() : ""}`;
  }
  return `${d.d} ${MN[lang][d.m - 1]}${d.y !== today.y ? " " + d.y : ""}`;
}
export function monthLabel(m: number, lang: Lang, withYear = false) {
  return monthName(m, lang) + (withYear ? " " + yOf(m) : "");
}
