// Sample data so a new owner can try Roofly with realistic records.
// Everything is created under one property marked as the sample, so it can be removed in one go.
import type { SupabaseClient } from "@supabase/supabase-js";
import { BSDate, D, addDays, mi, mLen, toKey, yOf } from "./bs";

export const SAMPLE_AREA = "__sample__";

export async function addSample(sb: SupabaseClient, today: BSDate, by: string) {
  const M = mi(today);
  const { data: p, error } = await sb.from("properties").insert({ name: "Sample house", area: SAMPLE_AREA, def_rate: 13, def_charges: [{ name: "Water", a: 500 }, { name: "Rubbish", a: 200 }] }).select().single();
  if (error || !p) throw error;
  const { data: us, error: e2 } = await sb.from("units").insert(["Room 1", "Room 2", "Ground floor flat", "Shutter"].map((name, i) => ({ property_id: p.id, name, sort: i }))).select();
  if (e2 || !us) throw e2;
  const u = (n: string) => us.find((z) => z.name === n)!.id;
  const ten = (o: Record<string, unknown>) => ({ notice_days: 35, lang: "ne", rate: 13, charges: [], ...o });
  const { data: ts, error: e3 } = await sb.from("tenants").insert([
    ten({ unit_id: u("Room 1"), name: "Sita Shrestha", phone: "9841234567", due: "5", start_on: toKey(D(M - 8, 5)), deposit: 24000, opening_reading: 4100, rent_changes: [{ amount: 12000, from_month: M - 8 }] }),
    ten({ unit_id: u("Room 2"), name: "Ram Karki", phone: "9801122334", due: "1", start_on: toKey(D(M - 5, 1)), deposit: 10000, opening_reading: 2210, rent_changes: [{ amount: 10000, from_month: M - 5 }] }),
    ten({ unit_id: u("Ground floor flat"), name: "Anita Maharjan", phone: "9860011223", lang: "en", due: "L", start_on: toKey(D(M - 3, mLen(M - 3))), deposit: 44000, opening_reading: 880, charges: [{ name: "Water", a: 500 }, { name: "Rubbish", a: 200 }], rent_changes: [{ amount: 22000, from_month: M - 3 }] }),
  ]).select();
  if (e3 || !ts) throw e3;
  const id = (n: string) => ts.find((x) => x.name === n)!.id;
  const pays: Record<string, unknown>[] = [];
  let n = 0;
  const pay = (tid: string, a: number, d: BSDate, method: string) => pays.push({ tenant_id: tid, kind: "pay", amount: a, on_date: toKey(d), method, receipt_no: `${yOf(mi(d))}-S${String(++n).padStart(3, "0")}`, created_by_name: by });
  // Sita pays every month on the 7th (or today if the 7th hasn't come yet this month)
  for (let m = M - 8; m <= M; m++) { const d = D(m, 7); if (m < M || today.d >= 7) pay(id("Sita Shrestha"), 12000, d, m % 2 ? "cash" : "esewa"); }
  // Ram paid every past month, and part of this month
  for (let m = M - 5; m < M; m++) pay(id("Ram Karki"), 10000, D(m, 3), "cash");
  pay(id("Ram Karki"), 2000, today.d > 1 ? addDays(today, -1) : today, "cash");
  // Anita paid her first month and four months in advance
  pay(id("Anita Maharjan"), 22700, D(M - 3, mLen(M - 3)), "bank");
  pays.push({ tenant_id: id("Anita Maharjan"), kind: "pay", amount: 22700 * 4, on_date: toKey(D(M - 3, mLen(M - 3))), method: "adv", receipt_no: `${yOf(M - 3)}-S${String(++n).padStart(3, "0")}`, created_by_name: by });
  const { error: e4 } = await sb.from("entries").insert(pays);
  if (e4) throw e4;
}

export async function removeSample(sb: SupabaseClient) {
  const { data: ps } = await sb.from("properties").select("id").eq("area", SAMPLE_AREA);
  for (const p of ps || []) {
    const { data: us } = await sb.from("units").select("id").eq("property_id", p.id);
    const ids = (us || []).map((u) => u.id);
    if (ids.length) await sb.from("tenants").delete().in("unit_id", ids);
    await sb.from("properties").delete().eq("id", p.id);
  }
}
