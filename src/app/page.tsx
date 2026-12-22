"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { Gate } from "@/components/Gate";
import { Shell } from "@/components/Shell";
import { Icon } from "@/components/Icon";
import { Av, Empty, PayForm, RemindForm, useTenantView } from "@/components/ui";
import { dayNum, fromKey, mi, monthName } from "@/lib/bs";
import { fmtRs, perMonth } from "@/lib/ledger";
import { addSample } from "@/lib/sample";
import { useState } from "react";

export default function Home() {
  return <Gate><HomeView /></Gate>;
}

function HomeView() {
  const { t, fd, today, profile, data, active, lang, unitOf, openSheet, occupant, sb, reload, snack } = useApp();
  const [busy, setBusy] = useState(false);
  const sample = async () => { setBusy(true); try { await addSample(sb, today, profile?.name || ""); await reload(); snack(t("sampleAdded")); } catch { snack(t("saveErr")); } setBusy(false); };
  const router = useRouter();
  const view = useTenantView();
  const m = mi(today);
  const greet = (
    <div className="greet">
      <h1 className="lt" tabIndex={-1}>{t("hello", { n: profile?.name || "" })}</h1>
      <p>{t("todayIs", { d: fd(today) })}</p>
    </div>
  );
  const fab = { label: t("recPayShort"), icon: "cash", onClick: () => router.push("/rentals?f=owes") };
  if (!data.properties.length)
    return (
      <Shell brand tabs>
        <div className="pad home">
          {greet}
          <Empty icon="bld" title={t("noPropsT")} text={t("noPropsS")}>
            <Link className="btn" href="/property/new"><Icon n="plus" />{t("addProp")}</Link>
            <button className="btn tx" type="button" onClick={sample} disabled={busy}>{t("trySample")}</button>
          </Empty>
        </div>
      </Shell>
    );

  const rows = active.map((x) => ({ x, v: view(x) }));
  const owing = rows.filter((r) => r.v.b > 0).sort((a, b) => b.v.late - a.v.late || b.v.b - a.v.b);
  const col = data.entries.filter((e) => e.kind === "pay" && !e.deleted_at && e.method !== "dep" && mi(fromKey(e.on_date)!) === m).reduce((s, e) => s + e.amount, 0);
  const elec = data.entries.filter((e) => e.kind === "elec" && !e.deleted_at && e.period === m).reduce((s, e) => s + e.amount, 0);
  const owed = owing.reduce((s, r) => s + r.v.b, 0);
  const exp = Math.max(active.reduce((s, x) => s + perMonth(x, m), 0) + elec, col + owed);
  const notDue = Math.max(0, exp - col - owed);
  const tot = Math.max(exp, 1);
  const vacant = data.units.filter((u) => !occupant(u.id));
  const oneProp = data.properties.length === 1;
  const end = dayNum(today) + 7;
  const up = rows
    .filter((r) => r.v.nd && !r.v.nd.now && r.v.nd.d && dayNum(r.v.nd.d) > dayNum(today) && dayNum(r.v.nd.d) <= end)
    .sort((a, b) => dayNum(a.v.nd!.d!) - dayNum(b.v.nd!.d!))
    .slice(0, 5);

  return (
    <Shell brand tabs fab={active.length ? fab : null}>
      <div className="pad home">
        {greet}
        <section className="hero sum" aria-label={t("collectedIn", { m: monthName(m, lang) })}>
          <p className="lbl"><i className="dot a" />{t("collectedIn", { m: monthName(m, lang) })}</p>
          <p className="big"><span>{fmtRs(col)}</span><small>{t("ofExp", { a: fmtRs(exp) })}</small></p>
          <div className="segbar" role="img" aria-label={t("barSay", { a: fmtRs(col), b: fmtRs(owed) })}>
            <i className="a" style={{ width: (col / tot) * 100 + "%" }} />
            <i className="b" style={{ width: (owed / tot) * 100 + "%" }} />
          </div>
          <dl className="sstats">
            <div><dt><i className="dot b" />{t("lgOwed")}</dt><dd>{fmtRs(owed)}</dd></div>
            <div><dt><i className="dot c" />{t("lgNotDue")}</dt><dd>{fmtRs(notDue)}</dd></div>
          </dl>
        </section>

        <h2 className="sh">{t("whoOwes")}{owing.length > 5 && <Link className="lk" href="/rentals?f=owes">{t("seeAll", { n: owing.length })}</Link>}</h2>
        {!active.length ? (
          <Empty icon="user" title={t("noTenT")} text={t("noTenS")}>
            <Link className="btn" href="/move-in"><Icon n="plus" />{t("moveIn")}</Link>
            <button className="btn tx" type="button" onClick={sample} disabled={busy}>{t("trySample")}</button>
          </Empty>
        ) : !owing.length ? (
          <div className="allpaid"><Icon n="check" /><span>{t("allPaid", { m: monthName(m, lang) })}</span></div>
        ) : (
          <ul className="list owes">
            {owing.slice(0, 5).map(({ x, v }) => {
              const o = unitOf(x.unit_id);
              const where = oneProp ? o.u?.name : `${o.u?.name} · ${o.p?.name}`;
              return (
                <li key={x.id}>
                  <Link className="row" href={`/tenant/${x.id}`}>
                    <Av name={x.name} />
                    <span className="tx"><span className="r1">{x.name}</span><span className="r2">{where} · <span className={v.late > 0 ? "late" : ""}>{v.txt}</span></span></span>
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
        )}

        {vacant.length > 0 && (
          <>
            <h2 className="sh">{t("toDo")}</h2>
            <ul className="list">
              <li>
                <Link className="row" href="/rentals?f=vacant">
                  <span className="av sq"><Icon n="door" /></span>
                  <span className="tx"><span className="r1">{t(vacant.length === 1 ? "vacN1" : "vacN", { n: vacant.length })}</span><span className="r2">{t("vacS")}</span></span>
                  <Icon n="chev" className="chev" />
                </Link>
              </li>
            </ul>
          </>
        )}

        {up.length > 0 && (
          <>
            <h2 className="sh">{t("comingUp")}</h2>
            <ul className="list">
              {up.map(({ x, v }) => (
                <li key={x.id}>
                  <Link className="row" href={`/tenant/${x.id}`}>
                    <span className="av sq"><Icon n="cal" /></span>
                    <span className="tx"><span className="r1">{t("rentDueX", { n: x.name })}</span><span className="r2">{fmtRs(v.nd!.a)}{v.nd!.part ? ` (${t("afterCredit")})` : ""}</span></span>
                    <span className="when">{fd(v.nd!.d)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Shell>
  );
}
