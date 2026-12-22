"use client";
import { useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Gate } from "@/components/Gate";
import { Shell, H1 } from "@/components/Shell";
import { Av, Empty } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { fromKey, mi, monthName } from "@/lib/bs";
import { fmtRs } from "@/lib/ledger";

const MCOL: Record<string, string> = { cash: "#6366F1", esewa: "#38BDF8", khalti: "#A78BFA", bank: "#64748B", adv: "#F59E0B" };

export default function Money() {
  return <Gate><MoneyView /></Gate>;
}

function MoneyView() {
  const { t, fd, data, today, lang, active } = useApp();
  const [m, setM] = useState(mi(today));
  const ps = data.entries.filter((e) => e.kind === "pay" && e.method !== "dep" && mi(fromKey(e.on_date)!) === m).sort((a, b) => (b.on_date + b.created_at).localeCompare(a.on_date + a.created_at));
  const liveP = ps.filter((e) => !e.deleted_at);
  const tot = liveP.reduce((s, e) => s + e.amount, 0);
  const by: Record<string, number> = {};
  liveP.forEach((e) => { by[e.method!] = (by[e.method!] || 0) + e.amount; });
  const keys = Object.keys(by).sort((a, b) => by[b] - by[a]);
  const held = active.reduce((s, x) => s + x.deposit, 0);
  const days = [...new Set(ps.map((e) => e.on_date))];
  const name = (id: string) => data.tenants.find((x) => x.id === id)?.name || "";
  return (
    <Shell tabs title={t("tMoney")}>
      <div className="pad money">
        <H1>{t("tMoney")}</H1>
        <div className="mtabs" role="group" aria-label={t("month")}>
          {[0, 1, 2, 3, 4, 5].map((k) => mi(today) - k).map((mm) => (
            <button key={mm} type="button" aria-pressed={mm === m} onClick={() => setM(mm)}>{monthName(mm, lang)}</button>
          ))}
        </div>
        <section className="msum">
          <p className="mlbl"><span>{t("collectedIn", { m: monthName(m, lang) })}</span>{liveP.length > 0 && <span>{t(liveP.length === 1 ? "nPay1" : "nPay", { n: liveP.length })}</span>}</p>
          <p className="mtotal">{fmtRs(tot)}</p>
          {keys.length > 0 && (
            <>
              <div className="mbar" role="img" aria-label={keys.map((k) => t(k) + " " + fmtRs(by[k])).join(", ")}>
                {keys.map((k) => <i key={k} style={{ width: (by[k] / tot) * 100 + "%", background: MCOL[k] }} />)}
              </div>
              <dl className="mleg">{keys.map((k) => <div key={k}><i style={{ background: MCOL[k] }} /><dt>{t(k)}</dt><dd>{fmtRs(by[k])}</dd></div>)}</dl>
            </>
          )}
        </section>
        <ul className="list mdep">
          <li><div className="row"><span className="av sq"><Icon n="key" /></span><span className="tx"><span className="r1">{t("depHeldT")}</span><span className="r2">{t(active.filter((x) => x.deposit > 0).length === 1 ? "depRowS1" : "depRowS", { n: active.filter((x) => x.deposit > 0).length })}</span></span><span className="amt">{fmtRs(held)}</span></div></li>
        </ul>
        <h2 className="sh">{t("payments")}</h2>
        {!ps.length ? <Empty icon="wallet" title={t("noPayT", { m: monthName(m, lang) })} text={t("noPayS")} /> : (
          <ul className="list plist">
            {days.map((d) => [
              <li className="dayh" key={"h" + d}><span>{fd(fromKey(d))}</span></li>,
              ...ps.filter((e) => e.on_date === d).map((e) => (
                <li key={e.id}>
                  <div className={"row" + (e.deleted_at ? " dim del" : "")}>
                    <Av name={name(e.tenant_id)} />
                    <span className="tx"><span className="r1">{name(e.tenant_id)}</span><span className="r2"><i className="mdot" style={{ background: MCOL[e.method!] }} />{t(e.method!)}{e.created_by_name ? " · " + t("byX", { n: e.created_by_name }) : ""}</span></span>
                    <span className="rt2"><span className="amt">{fmtRs(e.amount)}</span>{e.receipt_no && <span className="rcn">{e.receipt_no}</span>}</span>
                  </div>
                </li>
              )),
            ])}
          </ul>
        )}
      </div>
    </Shell>
  );
}
