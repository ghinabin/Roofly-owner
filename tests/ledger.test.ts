import { test } from "node:test";
import assert from "node:assert/strict";
import { mLen, todayBS, toKey, fromKey, addDays, cmpD, mi, D } from "../src/lib/bs";
import { bal, paidTo, nextDue, lateDays, autoCharges, coverInfo, Tenant, Entry } from "../src/lib/ledger";

const today = { y: 2083, m: 7, d: 13 }; // 13 Kartik 2083
const T = (o: Partial<Tenant>): Tenant => ({ id: "t", unit_id: "u", name: "Ram", phone: "98", lang: "ne", due: "5", start_on: "2083-03-05", notice_days: 35, deposit: 0, rate: 0, opening_reading: null, charges: [], ended_on: null, charged_to: null, rent_changes: [{ amount: 12000, from_month: mi({ y: 2083, m: 3, d: 1 }) }], ...o });
let n = 0;
const pay = (a: number, on = "2083-07-06"): Entry => ({ id: "e" + n++, tenant_id: "t", kind: "pay", amount: a, period: null, on_date: on, method: "cash", receipt_no: null, note: null, deleted_at: null, created_by_name: null });

test("calendar basics", () => {
  assert.equal(mLen(mi({ y: 2081, m: 1, d: 1 })), 31);
  assert.equal(toKey(fromKey("2083-09-07")!), "2083-09-07");
  const a = { y: 2083, m: 7, d: 30 };
  assert.ok(cmpD(addDays(a, 1), a) === 1);
  assert.equal(addDays(D(mi(a), mLen(mi(a))), 1).d, 1);
  const tb = todayBS(new Date("2026-12-22T06:00:00Z"));
  assert.deepEqual(tb, { y: 2083, m: 9, d: 7 });
});

test("rent charged from move-in to today", () => {
  const x = T({});
  // Asar..Kartik = 5 months
  assert.equal(autoCharges(x, today).length, 5);
  assert.equal(bal(x, [], today), 60000);
});

test("overpayment counts toward future rent", () => {
  const x = T({ start_on: "2083-07-05" });
  // one month charged (12000); pays 15000 -> credit 3000, next month owes 9000
  const es = [pay(15000)];
  assert.equal(bal(x, es, today), -3000);
  const nd = nextDue(x, es, today)!;
  assert.equal(nd.a, 9000);
  assert.equal(nd.part, true);
});

test("two months paid ahead", () => {
  const x = T({ start_on: "2083-07-05" });
  const es = [pay(36000)];
  const pt = paidTo(x, es, today)!;
  assert.equal(pt.m, 9); // paid to end of Poush
  assert.equal(coverInfo(x, -24000, today, "en").key, "hintCover");
});

test("late days and deleted payments", () => {
  const x = T({ start_on: "2083-07-05" });
  assert.equal(lateDays(x, [], today), 8);
  const p = pay(12000); p.deleted_at = "now";
  assert.equal(bal(x, [p], today), 12000);
});

test("last-day due and charges", () => {
  const x = T({ start_on: "2083-06-30", due: "L", charges: [{ name: "Water", a: 500 }] });
  const c = autoCharges(x, today);
  assert.equal(c.filter((l) => l.kind === "rent").length, 1); // Kartik last day not reached
  assert.equal(bal(x, [], today), 12500);
});
