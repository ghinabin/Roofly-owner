"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { Gate } from "@/components/Gate";
import { Shell, H1 } from "@/components/Shell";
import { Field } from "@/components/Form";

export default function NewProperty() {
  return <Gate><Form /></Gate>;
}

function Form() {
  const { t, sb, reload, snack } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [units, setUnits] = useState<string[]>([""]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setErr(t("nameReq")); return; }
    setBusy(true);
    const { data: p, error } = await sb.from("properties").insert({ name: name.trim(), area: area.trim() }).select().single();
    if (error || !p) { setBusy(false); snack(t("saveErr")); return; }
    const list = units.map((u, i) => u.trim() || (units.length === 1 ? name.trim() : t("unitN", { n: i + 1 })));
    const { error: e2 } = await sb.from("units").insert(list.map((u, i) => ({ property_id: p.id, name: u, sort: i })));
    if (e2) { setBusy(false); snack(t("saveErr")); return; }
    await reload();
    router.replace("/rentals");
  };
  return (
    <Shell back title={t("addProp")} alwaysTitle>
      <div className="pad nob">
        <H1 sm sub={t("addPropS")}>{t("addProp")}</H1>
        <form onSubmit={save} noValidate>
          <Field id="pn" label={t("propName")} value={name} onChange={setName} help={t("propNameH")} error={err} />
          <Field id="pa" label={t("area")} value={area} onChange={setArea} optional />
          <h2 className="sh">{t("nameUnits")}</h2>
          <p className="help" style={{ marginTop: -4 }}>{t("unitsH")}</p>
          {units.map((u, i) => (
            <Field key={i} id={"un" + i} label={t("unitN", { n: i + 1 })} value={u} onChange={(v) => setUnits(units.map((z, j) => (j === i ? v : z)))} />
          ))}
          <button className="btn gh sm" type="button" onClick={() => setUnits([...units, ""])}>+ {t("addUnit")}</button>
          <div className="btns"><button className="btn" type="submit" disabled={busy}>{t("saveProp")}</button></div>
        </form>
      </div>
    </Shell>
  );
}
