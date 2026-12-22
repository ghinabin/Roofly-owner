"use client";
import { ReactNode, useState } from "react";
import ILL from "@/lib/illu.json";
import { useApp } from "./AppProvider";
import { Icon, avClass } from "./Icon";
import { Chips, Field, num } from "./Form";
import { addDays, fd as fdRaw, mi, monthName, toKey, yOf } from "@/lib/bs";
import { Tenant, bal, coverInfo, fmtRs, initials, lateDays, nextDue, oldestDue, paidTo, rentAt } from "@/lib/ledger";

const ILLU = (ILL as { ILLU: Record<string, string>; MAP: Record<string, string> });

export function Empty({ icon, title, text, children }: { icon: string; title: string; text: string; children?: ReactNode }) {
  const art = ILLU.ILLU[ILLU.MAP[icon]];
  return (
    <div className="empty">
      {art ? <span dangerouslySetInnerHTML={{ __html: art }} /> : <div className="ei"><Icon n={icon} /></div>}
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function Av({ name }: { name: string }) {
  return <span className={"av " + avClass(name)} aria-hidden="true">{initials(name)}</span>;
}

/** Everything a screen needs to show one tenant's money position. */
export function useTenantView() {
  const { entriesOf, today, t, fd, lang } = useApp();
  return (x: Tenant) => {
    const es = entriesOf(x.id);
    const b = bal(x, es, today);
    const late = lateDays(x, es, today);
    const nd = nextDue(x, es, today);
    const pt = b < 0 ? paidTo(x, es, today) : null;
    let txt: string;
    let tone: "late" | "due" | "ahead" | "paid";
    if (b > 0) { txt = late > 0 ? t(late === 1 ? "lateN1" : "lateN", { n: late }) : t("dueOn", { d: fd(oldestDue(x, es, today)) }); tone = late > 0 ? "late" : "due"; }
    else if (b < 0) { txt = pt ? t("paidTo", { m: monthName(mi(pt), lang) }) : t("paidAheadA", { a: fmtRs(-b) }); tone = "ahead"; }
    else { txt = t("paidUp"); tone = "paid"; }
    return { es, b, late, nd, pt, txt, tone };
  };
}

/** Record a payment (sheet). Extra money always counts toward future rent. */
export function PayForm({ x, onDone }: { x: Tenant; onDone?: () => void }) {
  const { t, today, sb, reload, snack, closeSheet, profile, entriesOf, unitLabel, lang: lg, cal } = useApp();
  const view = useTenantView();
  const v = view(x);
  const lastMethod = (entriesOf(x.id).filter((e) => e.kind === "pay" && e.method && ["cash", "esewa", "khalti", "bank"].includes(e.method)).pop()?.method || "cash") as "cash" | "esewa" | "khalti" | "bank";
  const start = v.b > 0 ? v.b : v.nd?.a || rentAt(x, mi(today));
  const [amt, setAmt] = useState(String(start));
  const [method, setMethod] = useState(lastMethod);
  const [when, setWhen] = useState<"0" | "1">("0");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const a = num(amt);
  const hint = a > 0 ? coverInfo(x, v.b - a, today, lg) : null;
  const hintTxt = hint ? (hint.key === "hintCoverPlus" ? t("hintCoverPlus", hint.v) : t(hint.key, hint.v)) : "";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (a <= 0) { setErr(t("amtReq")); return; }
    setBusy(true);
    const d = when === "0" ? today : addDays(today, -1);
    const rc = await sb.rpc("next_receipt", { p_year: yOf(mi(d)) });
    const { error } = await sb.from("entries").insert({ tenant_id: x.id, kind: "pay", amount: a, on_date: toKey(d), method, receipt_no: rc.data ?? null, note: note.trim() || null, created_by_name: profile?.name || null });
    setBusy(false);
    if (error) { setErr(t("saveErr")); return; }
    await reload();
    closeSheet();
    snack(t("paySaved", { a: fmtRs(a), n: x.name.split(" ")[0] }));
    onDone?.();
  };
  return (
    <form onSubmit={save} noValidate>
      <p className="small" style={{ margin: "0 0 12px" }}>{unitLabel(x)} · {v.txt}{v.b > 0 ? " · " + t("owesA", { a: fmtRs(v.b) }) : ""}</p>
      <Field id="pa" label={t("amount")} inputMode="numeric" pre="Rs" className="amtinp" value={amt} onChange={setAmt} error={err} help={<span aria-live="polite">{hintTxt}</span>} autoFocus />
      <Chips name="pm" legend={t("paidBy")} value={method} onChange={setMethod} options={[["cash", t("cash")], ["esewa", t("esewa")], ["khalti", t("khalti")], ["bank", t("bank")]]} />
      <Chips name="pdc" legend={t("date")} value={when} onChange={setWhen} options={[["0", t("today") + " · " + fdRaw(today, lg, cal, today)], ["1", t("yesterday")]]} />
      <Field id="pnote" label={t("note")} optional value={note} onChange={setNote} />
      <div className="btns"><button className="btn" type="submit" disabled={busy}>{t("savePay")}</button></div>
    </form>
  );
}

const APPS: [string, string, string][] = [["whatsapp", "WhatsApp", "#25D366"], ["viber", "Viber", "#7360F2"], ["sms", "SMS", "#5b6963"]];
const TPL = {
  ne: "नमस्ते {name} जी, {unit} को {month} सम्मको बाँकी {amount} छ। कृपया {date} भित्र तिर्नुहोस्।",
  en: "Namaste {name}, your balance for {unit} up to {month} is {amount}. Please pay by {date}.",
};
/** Remind a tenant through an app on the owner's phone. Nothing is sent by Roofly itself. */
export function RemindForm({ x }: { x: Tenant }) {
  const { t, today, unitOf, closeSheet, snack } = useApp();
  const view = useTenantView();
  const v = view(x);
  const lg = x.lang;
  const by = addDays(today, 3);
  const msg = TPL[lg]
    .replace("{name}", x.name.split(" ")[0])
    .replace("{unit}", unitOf(x.unit_id).u?.name || "")
    .replace("{month}", monthName(mi(today), lg))
    .replace("{amount}", fmtRs(v.b))
    .replace("{date}", fdRaw(by, lg, "bs", today));
  const [text, setText] = useState(msg);
  const phone = "977" + x.phone.replace(/\D/g, "").slice(-10);
  const enc = encodeURIComponent(text);
  const href = (app: string) => (app === "whatsapp" ? `https://wa.me/${phone}?text=${enc}` : app === "viber" ? `viber://forward?text=${enc}` : `sms:+${phone}?body=${enc}`);
  return (
    <div>
      <div className="fld">
        <label htmlFor="shtxt">{t("message")}</label>
        <textarea className="inp" id="shtxt" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <ul className="list">
        {APPS.map(([k, n, c]) => (
          <li key={k}>
            <a className="row" href={href(k)} target="_blank" rel="noreferrer" onClick={() => { closeSheet(); snack(t("openedApp", { a: n })); }}>
              <span className="av" style={{ background: c, color: "#fff" }}>{n[0]}</span>
              <span className="tx"><span className="r1">{n}</span></span>
              <Icon n="chev" className="chev" />
            </a>
          </li>
        ))}
        <li>
          <button className="row" type="button" onClick={() => { try { navigator.clipboard.writeText(text); } catch {} closeSheet(); snack(t("copied")); }}>
            <span className="av sq"><Icon n="share" /></span>
            <span className="tx"><span className="r1">{t("copyText")}</span></span>
          </button>
        </li>
      </ul>
    </div>
  );
}
