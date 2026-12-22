"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { Gate } from "@/components/Gate";
import { Shell, H1 } from "@/components/Shell";
import { Icon } from "@/components/Icon";
import { Av, Empty, PayForm, RemindForm, useTenantView } from "@/components/ui";
import { fromKey, monthName, mi } from "@/lib/bs";
import { fmtRs, bal } from "@/lib/ledger";
import { SAMPLE_AREA } from "@/lib/sample";

type F = "all" | "owes" | "vacant" | "past";

export default function Rentals() {
  return <Gate><Suspense><RentalsView /></Suspense></Gate>;
}

function RentalsView() {
  const { t, fd, data, active, unitOf, occupant, openSheet, entriesOf, today, lang } = useApp();
  const isOwner = true; // family roles come in a later step
  const sp = useSearchParams();
  const router = useRouter();
  const view = useTenantView();
  const [f, setF] = useState<F>((sp.get("f") as F) || "all");
  const [q, setQ] = useState("");
  const ql = q.toLowerCase();
  const oneProp = data.properties.length === 1;
  const owing = active.map((x) => ({ x, v: view(x) })).filter((r) => r.v.b > 0).sort((a, b) => b.v.late - a.v.late || b.v.b - a.v.b);
  const vac = data.units.filter((u) => !occupant(u.id));
  const past = data.tenants.filter((x) => x.ended_on);
  const match = (s: string) => !ql || s.toLowerCase().includes(ql);
  const cnt = (n: number) => (n ? <span className="fc">{n}</span> : null);

  const vacRow = (uid: string) => {
    const { u, p } = unitOf(uid);
    return (
      <li key={uid}>
        <div className="row">
          <span className="av sq"><Icon n="door" /></span>
          <span className="tx"><span className="r1">{u?.name}</span><span className="r2">{f === "vacant" && !oneProp ? `${p?.name} · ${t("vacant")}` : t("vacant")}</span></span>
          {isOwner && <Link className="pill o sm" href={`/move-in?unit=${uid}`}><Icon n="plus" />{t("moveIn")}</Link>}
        </div>
      </li>
    );
  };

  let list: React.ReactNode;
  if (!data.properties.length) {
    list = <Empty icon="bld" title={t("noPropsT")} text={t("noPropsS")}><Link className="btn" href="/property/new"><Icon n="plus" />{t("addProp")}</Link></Empty>;
  } else if (f === "owes") {
    const l = owing.filter((r) => match(r.x.name));
    list = l.length ? (
      <ul className="list owes">
        {l.map(({ x, v }) => {
          const o = unitOf(x.unit_id);
          return (
            <li key={x.id}>
              <Link className="row" href={`/tenant/${x.id}`}>
                <Av name={x.name} />
                <span className="tx"><span className="r1">{x.name}</span><span className="r2">{oneProp ? o.u?.name : `${o.u?.name} · ${o.p?.name}`} · <span className={v.late > 0 ? "late" : ""}>{v.txt}</span></span></span>
                <span className="amt amb-t">{fmtRs(v.b)}</span>
              </Link>
              <div className="rowacts">
                <button className="pill sm" type="button" onClick={() => openSheet(t("remT", { n: x.name.split(" ")[0] }), <RemindForm x={x} />)}><Icon n="bell" />{t("remind")}</button>
                <button className="pill sm p" type="button" onClick={() => openSheet(t("recPayX", { n: x.name.split(" ")[0] }), <PayForm x={x} />)}><Icon n="cash" />{t("record")}</button>
              </div>
            </li>
          );
        })}
      </ul>
    ) : <div className="allpaid"><Icon n="check" /><span>{t("allPaid", { m: monthName(mi(today), lang) })}</span></div>;
  } else if (f === "vacant") {
    const l = vac.filter((u) => match(u.name + " " + (unitOf(u.id).p?.name || "")));
    list = l.length ? <ul className="list">{l.map((u) => vacRow(u.id))}</ul> : <Empty icon="door" title={t("noVacT")} text={t("noVacS")} />;
  } else if (f === "past") {
    const l = past.filter((x) => match(x.name));
    list = l.length ? (
      <ul className="list">
        {l.map((x) => {
          const b = bal(x, entriesOf(x.id), today);
          return (
            <li key={x.id}>
              <Link className="row dim" href={`/tenant/${x.id}`}>
                <Av name={x.name} />
                <span className="tx"><span className="r1">{x.name}</span><span className="r2">{unitOf(x.unit_id).u?.name}</span><span className="r3">{t("movedOutOn", { d: fd(fromKey(x.ended_on)) })}</span></span>
                <span className={"amt" + (b > 0 ? " amb-t" : "")}>{b > 0 ? fmtRs(b) : ""}</span>
                <Icon n="chev" className="chev" />
              </Link>
            </li>
          );
        })}
      </ul>
    ) : <Empty icon="users" title={t("noPastT")} text={t("noPastS")} />;
  } else {
    const groups = data.properties.map((p) => {
      const us = data.units.filter((u) => u.property_id === p.id).filter((u) => match(u.name + " " + p.name + " " + (occupant(u.id)?.name || "")));
      if (!us.length) return null;
      const all = data.units.filter((u) => u.property_id === p.id);
      const o = all.filter((u) => occupant(u.id)).length;
      return (
        <section className="pgrp" key={p.id}>
          <div className="phead">
            <span className="pi"><Icon n="bld" /></span>
            <span className="tx"><span className="pn">{p.name}</span><span className="po">{t("occOf", { o, n: all.length })}{p.area ? " · " + (p.area === SAMPLE_AREA ? t("sampleTag") : p.area) : ""}</span></span>
          </div>
          <ul className="list">
            {us.map((u) => {
              const x = occupant(u.id);
              if (!x) return vacRow(u.id);
              const v = view(x);
              const line = v.b > 0 ? v.txt : v.b < 0 ? t("paidAhead") + (v.nd?.d ? " · " + t("nextOnD", { d: fd(v.nd.d) }) : "") : t("paidUp");
              return (
                <li key={u.id}>
                  <Link className="row" href={`/tenant/${x.id}`} aria-label={`${x.name}, ${u.name}, ${line}`}>
                    <Av name={x.name} />
                    <span className="tx"><span className="r1">{x.name}</span><span className="r2">{u.name}</span><span className={"r3 " + v.tone}>{v.tone === "paid" && <Icon n="check" />}{line}</span></span>
                    {v.b > 0 && <span className="amt amb-t">{fmtRs(v.b)}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      );
    });
    list = groups.some(Boolean) ? groups : <p className="lead">{t("noMatch", { q })}</p>;
  }

  return (
    <Shell tabs title={t("tRentals")} topRight={<Link className="tbtn2" href="/property/new"><Icon n="plus" />{t("propShort")}</Link>} fab={vac.length ? { label: t("moveIn"), icon: "plus", onClick: () => router.push("/move-in") } : null}>
      <div className="pad rentals">
        <H1>{t("tRentals")}</H1>
        <div className="search">
          <Icon n="search" />
          <label className="vh" htmlFor="rq">{t("search")}</label>
          <input className="inp" id="rq" type="search" placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="fchips" role="group" aria-label={t("filter")}>
          {([["all", t("fAll"), 0], ["owes", t("fOwes"), owing.length], ["vacant", t("fVacant"), vac.length], ["past", t("fPast"), past.length]] as [F, string, number][]).map(([k, l, n]) => (
            <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)}>{l}{cnt(n)}</button>
          ))}
        </div>
        {list}
      </div>
    </Shell>
  );
}
