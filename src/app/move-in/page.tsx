"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { Gate } from "@/components/Gate";
import { Shell, H1 } from "@/components/Shell";
import { Chips, Field, Stepline, num } from "@/components/Form";
import { DatePick } from "@/components/DatePick";
import { Empty } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { BSDate, mi, monthName, toKey, yOf } from "@/lib/bs";
import { fmtRs } from "@/lib/ledger";
import type { Lang } from "@/lib/bs";
import Link from "next/link";

export default function MoveIn() {
  return <Gate><Suspense><MoveInFlow /></Suspense></Gate>;
}

function MoveInFlow() {
  const { t, data, occupant, unitOf, today, sb, reload, snack, lang, profile } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const fixed = sp.get("unit");
  const vac = data.units.filter((u) => !occupant(u.id));
  const [step, setStep] = useState(1);
  const [unit, setUnit] = useState(fixed || "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [tlang, setTlang] = useState<Lang>("ne");
  const [rent, setRent] = useState("");
  const [due, setDue] = useState(String(today.d <= 28 ? today.d : "L"));
  const [start, setStart] = useState<BSDate>(today);
  const [notice, setNotice] = useState("35");
  const [dep, setDep] = useState("");
  const [adv, setAdv] = useState("");
  const prop = unit ? unitOf(unit).p : data.properties[0];
  const [charges, setCharges] = useState(() => (prop?.def_charges || []).map((c) => ({ ...c, on: true })));
  const [meter, setMeter] = useState(true);
  const [rate, setRate] = useState(String(prop?.def_rate ?? 13));
  const [open, setOpen] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const per = num(rent) + charges.filter((c) => c.on).reduce((s, c) => s + c.a, 0);
  const advMonths = per ? Math.floor(num(adv) / per) : 0;
  const o = unit ? unitOf(unit) : null;
  const names = [t("miS1"), t("miS2"), t("miS3")];
  const back = () => (step > 1 ? setStep(step - 1) : router.back());
  const dueOpts = useMemo(() => [...Array.from({ length: 28 }, (_, i) => String(i + 1)), "L"], []);

  if (!vac.length && !fixed)
    return (
      <Shell back title={t("moveInT")}>
        <div className="pad nob">
          <Empty icon="door" title={t("noVacT")} text={t("noVacS2")}><Link className="btn" href="/property/new">{t("addProp")}</Link></Empty>
        </div>
      </Shell>
    );

  const next1 = (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!unit) er.mu = t("unitReq");
    if (!name.trim()) er.mn = t("nameReq");
    if (!/^9\d{9}$/.test(phone.replace(/\D/g, ""))) er.mph = t("phoneBad");
    setErr(er);
    if (!Object.keys(er).length) setStep(2);
  };
  const next2 = (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (num(rent) <= 0) er.mr = t("rentReq");
    setErr(er);
    if (!Object.keys(er).length) setStep(3);
  };
  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (meter && open.trim() === "") er.mop = t("openNeeded");
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    const { data: x, error } = await sb.from("tenants").insert({
      unit_id: unit, name: name.trim(), phone: phone.replace(/\D/g, ""), lang: tlang, due, start_on: toKey(start),
      notice_days: num(notice), deposit: num(dep), rate: meter ? num(rate) : 0, opening_reading: meter ? num(open) : null,
      charges: charges.filter((c) => c.on).map((c) => ({ name: c.name, a: c.a })), rent_changes: [{ amount: num(rent), from_month: mi(start) }],
    }).select().single();
    if (error || !x) { setBusy(false); snack(t("saveErr")); return; }
    if (num(adv) > 0) {
      const rc = await sb.rpc("next_receipt", { p_year: yOf(mi(start)) });
      await sb.from("entries").insert({ tenant_id: x.id, kind: "pay", amount: num(adv), method: "adv", on_date: toKey(start), receipt_no: rc.data ?? null, note: null, created_by_name: profile?.name || null });
    }
    await reload();
    setBusy(false);
    snack(t("movedInX", { n: name.split(" ")[0], u: o?.u?.name || "" }));
    router.replace(`/tenant/${x.id}`);
  };

  return (
    <Shell back={back} title={t("moveInT")} alwaysTitle>
      <div className="pad nob miv">
        <Stepline names={names} cur={step} />
        {step === 1 && (
          <>
            <H1 sm>{t("miS1")}</H1>
            <form onSubmit={next1} noValidate>
              {fixed && o?.u ? (
                <div className="card flat" style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span className="av sq" style={{ width: 40, height: 40, borderRadius: 12, background: "var(--tint)", color: "var(--pri)", display: "grid", placeItems: "center" }}><Icon n="door" /></span>
                  <span><b>{o.u.name}</b><br /><span className="small">{o.p?.name}</span></span>
                </div>
              ) : (
                <div className="fld">
                  <label htmlFor="mu">{t("chooseUnit")}</label>
                  <select className="inp" id="mu" value={unit} aria-invalid={err.mu ? true : undefined} onChange={(e) => setUnit(e.target.value)}>
                    <option value="">—</option>
                    {vac.map((u) => <option key={u.id} value={u.id}>{u.name} · {unitOf(u.id).p?.name}</option>)}
                  </select>
                  <p className="err" role="alert">{err.mu || ""}</p>
                </div>
              )}
              <Field id="mn" label={t("fullName")} value={name} onChange={setName} error={err.mn} />
              <Field id="mph" label={t("mobile")} type="tel" inputMode="numeric" pre="+977" maxLength={10} value={phone} onChange={setPhone} help={t("mobileH")} error={err.mph} />
              <Chips name="ml" legend={t("tenantLang")} value={tlang} onChange={setTlang} options={[["ne", "नेपाली"], ["en", "English"]]} />
              <p className="help" style={{ marginTop: -8 }}>{t("tenantLangH")}</p>
              <div className="bottombar"><button className="btn" type="submit" style={{ width: "100%" }}>{t("next")}</button></div>
            </form>
          </>
        )}
        {step === 2 && (
          <>
            <H1 sm sub={name}>{t("miS2")}</H1>
            <form onSubmit={next2} noValidate>
              <Field id="mr" label={t("monthlyRent")} inputMode="numeric" pre="Rs" className="amtinp" placeholder="0" value={rent} onChange={setRent} error={err.mr} />
              <fieldset className="fld">
                <legend>{t("dueDay")}</legend>
                <div className="daygrid">
                  {dueOpts.map((d) => (
                    <label key={d} className={d === "L" ? "last" : ""}>
                      <input type="radio" name="md" value={d} checked={due === d} onChange={() => setDue(d)} />
                      <span>{d === "L" ? t("lastDay") : d}</span>
                    </label>
                  ))}
                </div>
                <p className="help">{t("dueH")}</p>
              </fieldset>
              <DatePick id="ms" label={t("moveInDate")} value={start} onChange={setStart} />
              <Field id="mno" label={t("noticeDays")} inputMode="numeric" value={notice} onChange={setNotice} help={t("noticeH")} />
              <div className="bottombar"><button className="btn" type="submit" style={{ width: "100%" }}>{t("next")}</button></div>
            </form>
          </>
        )}
        {step === 3 && (
          <>
            <H1 sm sub={name}>{t("miS3")}</H1>
            <form onSubmit={finish} noValidate>
              <Field id="mdep" label={t("depRecv")} inputMode="numeric" pre="Rs" optional value={dep} onChange={setDep} />
              <Field id="madv" label={t("advRecv")} inputMode="numeric" pre="Rs" optional value={adv} onChange={setAdv}
                help={num(adv) && per ? (advMonths ? t("paidUntil", { m: monthName(mi(start) + advMonths - 1, lang) }) : t("advLess")) : t("advH")} />
              <fieldset className="fld">
                <legend>{t("monthlyCharges")}</legend>
                {charges.length ? charges.map((c, i) => (
                  <label className="toggle" key={c.name} style={{ borderTop: "1px solid var(--line)" }}>
                    <span className="tx"><b>{c.name}</b> · {fmtRs(c.a)}</span>
                    <input className="sw2" type="checkbox" checked={c.on} onChange={(e) => setCharges(charges.map((z, j) => (j === i ? { ...z, on: e.target.checked } : z)))} />
                  </label>
                )) : <p className="small">{t("noCharges")}</p>}
              </fieldset>
              <fieldset className="fld">
                <legend>{t("electricity")}</legend>
                <label className="toggle">
                  <span className="tx">{t("hasMeter")}</span>
                  <input className="sw2" type="checkbox" checked={meter} onChange={(e) => setMeter(e.target.checked)} />
                </label>
                {meter && (
                  <>
                    <Field id="mrate" label={t("ratePerUnit")} inputMode="numeric" pre="Rs" value={rate} onChange={setRate} />
                    <Field id="mop" label={t("openRd")} inputMode="numeric" value={open} onChange={setOpen} error={err.mop} />
                  </>
                )}
              </fieldset>
              <section className="card tintc" aria-live="polite">
                <h3 style={{ margin: "0 0 8px" }}>{t("summary")}</h3>
                <div className="bl"><span>{t("unit")}</span><b>{o?.u?.name}</b></div>
                <div className="bl"><span>{t("rentPM")}</span><b className="num">{fmtRs(num(rent))}</b></div>
                {per > num(rent) && <div className="bl"><span>{t("monthlyCharges")}</span><b className="num">{fmtRs(per - num(rent))}</b></div>}
                <div className="bl"><span>{t("dueDay")}</span><b>{due === "L" ? t("lastDay") : t("dayN", { n: due })}</b></div>
                <div className="bl"><span>{t("depHeld")}</span><b className="num">{fmtRs(num(dep))}</b></div>
                <div className="bl tot"><span>{t("firstBill")}</span><b className="num">{fmtRs(per)}</b></div>
              </section>
              <div className="bottombar"><button className="btn" type="submit" style={{ width: "100%" }} disabled={busy}>{t("moveInX", { n: name.split(" ")[0] })}</button></div>
            </form>
          </>
        )}
      </div>
    </Shell>
  );
}
