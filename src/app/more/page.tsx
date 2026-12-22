"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { Gate } from "@/components/Gate";
import { Shell, H1 } from "@/components/Shell";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/ledger";
import { hardGo, isDemo } from "@/lib/demo-client";
import { useState } from "react";
import { SAMPLE_AREA, addSample, removeSample } from "@/lib/sample";

export default function More() {
  return <Gate><MoreView /></Gate>;
}

function MoreView() {
  const { t, profile, email, lang, cal, saveProfile, sb, snack, data, today, reload } = useApp();
  const [busy, setBusy] = useState(false);
  const hasSample = data.properties.some((p) => p.area === SAMPLE_AREA);
  const toggleSample = async () => {
    setBusy(true);
    try {
      if (hasSample) { await removeSample(sb); snack(t("sampleRemoved")); } else { await addSample(sb, today, profile?.name || ""); snack(t("sampleAdded")); }
      await reload();
    } catch { snack(t("saveErr")); }
    setBusy(false);
  };
  const router = useRouter();
  const demo = isDemo();
  const signOut = async () => { await sb.auth.signOut(); if (demo) hardGo("/login"); else router.replace("/login"); };
  return (
    <Shell tabs title={t("tMore")}>
      <div className="pad morev">
        <H1>{t("tMore")}</H1>
        <div className="pcard" style={{ cursor: "default" }}>
          <span className="av pav">{initials(profile?.name || "?")}</span>
          <span className="tx"><span className="pn">{profile?.name}</span><span className="pp">{demo ? t("demoMode") : email}</span><span className="ps"><Icon n={demo ? "info" : "check"} />{demo ? t("demoModeS") : t("syncedNow")}</span></span>
        </div>
        <h2 className="sh">{t("manage")}</h2>
        <ul className="list set">
          <li><Link className="row" href="/property/new"><span className="si"><Icon n="bld" /></span><span className="tx"><span className="r1">{t("addProp")}</span></span><Icon n="chev" className="chev" /></Link></li>
          <li><button className="row" type="button" onClick={toggleSample} disabled={busy}><span className={"si" + (hasSample ? " neg-t" : "")}><Icon n={hasSample ? "trash" : "flask"} /></span><span className="tx"><span className={"r1" + (hasSample ? " neg-t" : "")}>{t(hasSample ? "removeSample" : "addSample")}</span><span className="r2">{t(hasSample ? "removeSampleS" : "addSampleS")}</span></span></button></li>
          <li><button className="row" type="button" onClick={() => snack(t("comingSoon"))}><span className="si"><Icon n="users" /></span><span className="tx"><span className="r1">{t("family")}</span><span className="r2">{t("comingSoon")}</span></span><Icon n="chev" className="chev" /></button></li>
        </ul>
        <h2 className="sh">{t("appSettings")}</h2>
        <ul className="list set">
          <li>
            <div className="row srow">
              <span className="si"><Icon n="globe" /></span>
              <span className="tx"><span className="r1">{t("language")}</span></span>
              <div className="seg sm" role="group" aria-label={t("language")}>
                <button type="button" aria-pressed={lang === "ne"} onClick={() => saveProfile({ lang: "ne" })}>नेपाली</button>
                <button type="button" aria-pressed={lang === "en"} onClick={() => saveProfile({ lang: "en" })}>English</button>
              </div>
            </div>
          </li>
          <li>
            <div className="row srow">
              <span className="si"><Icon n="cal" /></span>
              <span className="tx"><span className="r1">{t("calendar")}</span><span className="r2">{t("calHelp")}</span></span>
              <div className="seg sm" role="group" aria-label={t("calendar")}>
                <button type="button" aria-pressed={cal === "bs"} onClick={() => saveProfile({ cal: "bs" })}>बि.सं.</button>
                <button type="button" aria-pressed={cal === "ad"} onClick={() => saveProfile({ cal: "ad" })}>A.D.</button>
              </div>
            </div>
          </li>
          <li><button className="row" type="button" onClick={signOut}><span className="si neg-t"><Icon n="back" /></span><span className="tx"><span className="r1 neg-t">{demo ? t("leaveDemo") : t("signOut")}</span></span></button></li>
        </ul>
        <p className="small" style={{ textAlign: "center", marginTop: 24 }}>Roofly · v0.1</p>
      </div>
    </Shell>
  );
}
