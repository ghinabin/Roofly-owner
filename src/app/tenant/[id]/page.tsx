"use client";
import { use } from "react";
import Link from "next/link";
import { useApp } from "@/components/AppProvider";
import { Gate } from "@/components/Gate";
import { Shell, H1 } from "@/components/Shell";
import { Icon } from "@/components/Icon";
import { PayForm, RemindForm, useTenantView } from "@/components/ui";
import { fromKey, mi, monthLabel } from "@/lib/bs";
import { fmtRs, lines, rentAt } from "@/lib/ledger";

export default function TenantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Gate><TenantView id={id} /></Gate>;
}

function TenantView({ id }: { id: string }) {
  const { t, fd, data, today, unitLabel, openSheet, lang } = useApp();
  const view = useTenantView();
  const x = data.tenants.find((z) => z.id === id);
  if (!x) return (
    <Shell back="/rentals" title="">
      <div className="pad"><p className="lead">{t("noMatch", { q: "" })}</p><Link className="btn" href="/rentals">{t("tRentals")}</Link></div>
    </Shell>
  );
  const v = view(x);
  const tone = x.ended_on ? "" : v.b > 0 ? " owe" : v.b < 0 ? " ahead" : " ok";
  const lbl = x.ended_on ? t("movedOutOn", { d: fd(fromKey(x.ended_on)) }) : v.b > 0 ? t("owes") : v.b < 0 ? t("paidAhead") : t("balance");
  const stl = x.ended_on ? "" : v.b > 0 ? v.txt : v.pt ? t("thruM", { m: monthLabel(mi(v.pt), lang) }) : "";
  const first = x.name.split(" ")[0];

  // history grouped by month, newest first
  const ls = lines(x, v.es, today);
  const months = [...new Set(ls.map((l) => (l.kind === "pay" ? mi(l.date) : l.period ?? mi(l.date))))].sort((a, b) => b - a);

  return (
    <Shell back="/rentals" title={x.name}>
      <div className="pad tenv">
        <H1 sub={unitLabel(x)}>{x.name}</H1>
        <section className={"bpanel tb" + tone}>
          <p className="lbl">{lbl}{stl && <span className={"stl" + (v.b > 0 && v.late > 0 ? " late" : "")}>{stl}</span>}</p>
          <p className="big">{v.b === 0 ? (x.ended_on ? fmtRs(0) : <><Icon n="check" />{t("paidUp")}</>) : fmtRs(v.b)}</p>
          {v.nd && !v.nd.now && v.nd.d && !x.ended_on && (
            <p className="tmeta"><Icon n="cal" /><span>{t("nextPay", { a: fmtRs(v.nd.a), d: fd(v.nd.d) })}{v.nd.part ? " · " + t("afterCredit") : ""}</span></p>
          )}
          {!x.ended_on && (
            <>
              <button className="btn tpri" type="button" onClick={() => openSheet(t("recPayX", { n: first }), <PayForm x={x} />)}><Icon n="cash" />{t("recPay")}</button>
              <div className="tsec one">
                <button className="btn gh sm" type="button" disabled={v.b <= 0} onClick={() => openSheet(t("remT", { n: first }), <RemindForm x={x} />)}><Icon n="bell" />{t("remind")}</button>
              </div>
            </>
          )}
        </section>

        <h2 className="sh">{t("details")}</h2>
        <section className="dcard">
          <p className="dgl">{t("grpRent")}</p>
          <dl>
            <div className="dr"><dt>{t("rentPM")}</dt><dd><b>{fmtRs(rentAt(x, mi(today)))}</b></dd></div>
            <div className="dr"><dt>{t("dueDay")}</dt><dd>{x.due === "L" ? t("lastDay") : t("dayN", { n: x.due })}</dd></div>
            <div className="dr"><dt>{t("elecRate")}</dt><dd>{x.rate > 0 ? t("perUnit", { r: x.rate }) : t("noMeter")}</dd></div>
            <div className="dr"><dt>{t("monthlyCharges")}</dt><dd>{x.charges.length ? x.charges.map((c) => <span key={c.name} className="cl">{c.name} · {fmtRs(c.a)}</span>) : t("noChargesShort")}</dd></div>
          </dl>
          <p className="dgl">{t("grpStay")}</p>
          <dl>
            <div className="dr"><dt>{t("movedIn")}</dt><dd>{fd(fromKey(x.start_on))}</dd></div>
            <div className="dr"><dt>{t("depHeld")}</dt><dd>{fmtRs(x.deposit)}</dd></div>
            <div className="dr"><dt>{t("notice")}</dt><dd>{t("daysN", { n: x.notice_days })}</dd></div>
          </dl>
          <p className="dgl">{t("grpContact")}</p>
          <dl>
            <div className="dr ph"><dt>{t("mobile")}</dt><dd><span className="num">{x.phone}</span>{x.phone && <a className="callb" href={`tel:+977${x.phone}`} aria-label={t("callX", { n: x.name })}><Icon n="phone" /></a>}</dd></div>
            <div className="dr"><dt>{t("tenantLang")}</dt><dd>{x.lang === "ne" ? "नेपाली" : "English"}</dd></div>
          </dl>
        </section>

        <h2 className="sh">{t("history")}</h2>
        <div className="hist">
          {!months.length && <p className="small">{t("noHistory")}</p>}
          {months.map((m) => {
            const ch = ls.filter((l) => l.kind !== "pay" && (l.period ?? mi(l.date)) === m);
            const pays = ls.filter((l) => l.kind === "pay" && mi(l.date) === m);
            const c = ch.reduce((s, l) => s + l.amount, 0);
            const p = pays.reduce((s, l) => s + l.amount, 0);
            return (
              <details className="mon" key={m}>
                <summary>
                  <Icon n="chev" />
                  {monthLabel(m, lang, true)}
                  <span className="s2 num"><b>{fmtRs(c)}</b><span className={"ms" + (p >= c ? " ok" : "")}>{p >= c && c > 0 ? <><Icon n="check" />{t("monPaid")}</> : t("monPd", { p: fmtRs(p) })}</span></span>
                </summary>
                {[...ch, ...pays].sort((p1, p2) => (p1.date.y * 400 + p1.date.m * 32 + p1.date.d) - (p2.date.y * 400 + p2.date.m * 32 + p2.date.d)).map((l, i) => {
                  const isPay = l.kind === "pay";
                  const icn = l.kind === "rent" ? "home" : l.kind === "elec" ? "bolt" : l.kind === "chg" ? "drop" : l.kind === "ded" ? "door" : l.kind === "adj" ? "edit" : l.entry?.method === "dep" ? "key" : "cash";
                  const l1 = l.kind === "rent" ? t("rentE", { m: monthLabel(m, lang) }) : l.kind === "chg" ? `${l.name} · ${monthLabel(m, lang)}` : l.kind === "elec" ? t("elecE", { u: "" }) : l.kind === "ded" ? t("dedE", { x: l.entry?.note || "" }) : l.kind === "adj" ? t("adjE") : l.entry?.method === "adv" ? t("advE") : t("payE", { x: t(l.entry?.method || "cash") });
                  const l2 = fd(l.date) + (isPay && l.entry?.receipt_no ? " · " + l.entry.receipt_no : "") + (isPay && l.entry?.created_by_name ? " · " + t("byX", { n: l.entry.created_by_name }) : "");
                  return (
                    <div className="led" key={i}>
                      <span className={"li" + (isPay ? " p" : "")}><Icon n={icn} /></span>
                      <span className="lt"><span className="l1">{l1}</span><span className="l2">{l2}</span></span>
                      <span className="la">{isPay ? "− " : ""}{fmtRs(l.amount)}</span>
                    </div>
                  );
                })}
              </details>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}
