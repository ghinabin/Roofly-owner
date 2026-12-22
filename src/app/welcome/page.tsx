"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import ILL from "@/lib/illu.json";
import { useApp } from "@/components/AppProvider";
import { Gate } from "@/components/Gate";
import { Shell, H1 } from "@/components/Shell";
import { Chips, Field } from "@/components/Form";
import { Icon, Logo } from "@/components/Icon";
import type { Cal, Lang } from "@/lib/bs";

const ILLU = (ILL as { ILLU: Record<string, string> }).ILLU;

export default function Welcome() {
  return <Gate allowSetup><Setup /></Gate>;
}

function Setup() {
  const { t, lang, saveProfile, profile, sb, reload, snack } = useApp();
  const router = useRouter();
  const [step, setStep] = useState(0); // 0 language, 1-3 walkthrough, 4 name, 5 property, 6 unit names
  const [name, setName] = useState(profile?.name || "");
  const [cal, setCal] = useState<Cal>(profile?.cal || "bs");
  const [pName, setPName] = useState("");
  const [area, setArea] = useState("");
  const [n, setN] = useState(1);
  const [units, setUnits] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const setLang = (l: Lang) => saveProfile({ lang: l });

  const saveProperty = async (unitNames: string[]) => {
    setBusy(true);
    const { data: p, error } = await sb.from("properties").insert({ name: pName.trim(), area: area.trim(), def_charges: [] }).select().single();
    if (error || !p) { setBusy(false); snack(t("saveErr")); return; }
    const { error: e2 } = await sb.from("units").insert(unitNames.map((u, i) => ({ property_id: p.id, name: u, sort: i })));
    if (e2) { setBusy(false); snack(t("saveErr")); return; }
    await saveProfile({ onboarded: true, name: name.trim(), cal });
    await reload();
    setBusy(false);
    router.replace("/");
  };

  if (step === 0)
    return (
      <Shell noTop>
        <div className="pad nob">
          <div className="logo"><span className="mk"><Logo size={44} /></span>Roofly</div>
          <h1 className="lt" tabIndex={-1}><span lang="ne">आफ्नो भाषा छान्नुहोस्</span><br /><span lang="en" style={{ fontSize: 22, color: "var(--mut)" }}>Choose your language</span></h1>
          <fieldset style={{ marginTop: 20 }}>
            <legend className="vh">Language / भाषा</legend>
            {([["ne", "नेपाली", "Nepali"], ["en", "English", "अंग्रेजी"]] as [Lang, string, string][]).map(([v, a, b]) => (
              <label className="opt" key={v}>
                <input type="radio" name="lang" value={v} checked={lang === v} onChange={() => setLang(v)} />
                <span className="oi"><Icon n="globe" /></span>
                <span><span className="ot" lang={v}>{a}</span><span className="os">{b}</span></span>
              </label>
            ))}
          </fieldset>
          <div className="btns"><button className="btn" type="button" onClick={() => setStep(1)}>{t("cont")}</button></div>
        </div>
      </Shell>
    );

  if (step <= 3) {
    const W = [["house", "wt1T", "wt1S"], ["receipt", "wt2T", "wt2S"], ["family", "wt3T", "wt3S"]][step - 1];
    return (
      <Shell noTop>
        <div className="wt">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 48 }}>
            <button className="ib" type="button" onClick={() => setStep(step - 1)} aria-label={t("back")}><Icon n="back" /></button>
            <button className="btn tx sm" type="button" onClick={() => setStep(4)}>{t("skipWt")}</button>
          </div>
          <div className="wart"><div className="wcirc" dangerouslySetInnerHTML={{ __html: ILLU[W[0]].replace('class="illu"', "") }} /></div>
          <h1 tabIndex={-1}>{t(W[1])}</h1>
          <p>{t(W[2])}</p>
          <div className="dots" aria-label={t("stepOf", { a: step, b: 3 })}>{[1, 2, 3].map((i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
          <button className="btn" type="button" onClick={() => setStep(step + 1)}>{step < 3 ? t("next") : t("getStarted")}</button>
        </div>
      </Shell>
    );
  }

  if (step === 4)
    return (
      <Shell back={() => setStep(3)} title={t("nameTitle")}>
        <div className="pad nob">
          <p className="steplbl">{t("stepOf", { a: 1, b: 2 })}</p>
          <H1>{t("nameTitle")}</H1>
          <form noValidate onSubmit={(e) => { e.preventDefault(); if (!name.trim()) { setErr(t("nameReq")); return; } setErr(""); saveProfile({ name: name.trim(), cal }); setStep(5); }}>
            <Field id="nm" label={t("yourName")} autoComplete="name" value={name} onChange={setName} error={err} />
            <Chips name="cal" legend={t("calendar")} value={cal} onChange={setCal} options={[["bs", t("calBS")], ["ad", t("calAD")]]} />
            <p className="help" style={{ marginTop: -8 }}>{t("calHelp")}</p>
            <div className="btns"><button className="btn" type="submit">{t("cont")}</button></div>
          </form>
        </div>
      </Shell>
    );

  if (step === 5)
    return (
      <Shell back={() => setStep(4)} title={t("addProp")}>
        <div className="pad nob">
          <p className="steplbl">{t("stepOf", { a: 2, b: 2 })}</p>
          <H1 sub={t("addPropS")}>{t("addProp")}</H1>
          <form noValidate onSubmit={(e) => {
            e.preventDefault();
            if (!pName.trim()) { setErr(t("nameReq")); return; }
            setErr("");
            if (n > 1) { setUnits(Array.from({ length: n }, (_, i) => units[i] || t("unitN", { n: i + 1 }))); setStep(6); }
            else saveProperty([pName.trim()]);
          }}>
            <Field id="pn" label={t("propName")} value={pName} onChange={setPName} help={t("propNameH")} error={err} />
            <Field id="pa" label={t("area")} value={area} onChange={setArea} optional />
            <div className="fld">
              <label htmlFor="pu">{t("unitsN")}</label>
              <div className="stepper">
                <button className="ib" type="button" onClick={() => setN(Math.max(1, n - 1))} aria-label={t("fewer")}>−</button>
                <input className="inp num" id="pu" inputMode="numeric" value={n} onChange={(e) => setN(Math.min(50, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)))} aria-describedby="pu-h" />
                <button className="ib" type="button" onClick={() => setN(Math.min(50, n + 1))} aria-label={t("more1")}>+</button>
              </div>
              <p className="help" id="pu-h">{t("unitsH")}</p>
            </div>
            <div className="btns"><button className="btn" type="submit" disabled={busy}>{n > 1 ? t("next") : t("saveProp")}</button></div>
          </form>
        </div>
      </Shell>
    );

  return (
    <Shell back={() => setStep(5)} title={t("nameUnits")}>
      <div className="pad nob">
        <H1 sub={t("nameUnitsS")}>{t("nameUnits")}</H1>
        <form noValidate onSubmit={(e) => { e.preventDefault(); saveProperty(units.map((u, i) => u.trim() || t("unitN", { n: i + 1 }))); }}>
          {units.map((u, i) => (
            <Field key={i} id={"un" + i} label={t("unitN", { n: i + 1 })} value={u} onChange={(v) => setUnits(units.map((z, j) => (j === i ? v : z)))} />
          ))}
          <div className="btns"><button className="btn" type="submit" disabled={busy}>{t("saveProp")}</button></div>
        </form>
      </div>
    </Shell>
  );
}
