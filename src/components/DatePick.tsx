"use client";
import { useApp } from "./AppProvider";
import { BSDate, mLen, mi, monthName } from "@/lib/bs";

/** Simple Bikram Sambat date picker: day, month, year. */
export function DatePick({ id, label, value, onChange }: { id: string; label: string; value: BSDate; onChange: (d: BSDate) => void }) {
  const { lang, today } = useApp();
  const len = mLen(mi(value));
  const years = [today.y - 2, today.y - 1, today.y, today.y + 1];
  const set = (p: Partial<BSDate>) => {
    const n = { ...value, ...p };
    n.d = Math.min(n.d, mLen(mi(n)));
    onChange(n);
  };
  return (
    <fieldset className="fld">
      <legend id={id}>{label}</legend>
      <div className="dpick">
        <select className="inp" aria-label={label + " · day"} value={value.d} onChange={(e) => set({ d: Number(e.target.value) })}>
          {Array.from({ length: len }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
        <select className="inp" aria-label={label + " · month"} value={value.m} onChange={(e) => set({ m: Number(e.target.value) })}>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{monthName(i, lang)}</option>)}
        </select>
        <select className="inp" aria-label={label + " · year"} value={value.y} onChange={(e) => set({ y: Number(e.target.value) })}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
    </fieldset>
  );
}
