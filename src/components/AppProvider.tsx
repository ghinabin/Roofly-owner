"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { tr } from "@/lib/i18n";
import { BSDate, Cal, Lang, fd as fdRaw, todayBS } from "@/lib/bs";
import type { Entry, Tenant } from "@/lib/ledger";

export type Profile = { id: string; name: string; phone: string; lang: Lang; cal: Cal; onboarded: boolean };
export type Property = { id: string; name: string; area: string; def_rate: number; def_charges: { name: string; a: number }[]; created_at: string };
export type Unit = { id: string; property_id: string; name: string; sort: number };
export type Data = { properties: Property[]; units: Unit[]; tenants: Tenant[]; entries: Entry[] };
type Snack = { msg: string; action?: { label: string; fn: () => void } } | null;
type Sheet = { title: string; body: ReactNode } | null;

type Ctx = {
  sb: ReturnType<typeof createClient>;
  ready: boolean;
  email: string;
  profile: Profile | null;
  data: Data;
  lang: Lang;
  cal: Cal;
  today: BSDate;
  t: (k: string, v?: Record<string, string | number>) => string;
  fd: (d: BSDate | null) => string;
  reload: () => Promise<void>;
  saveProfile: (p: Partial<Profile>) => Promise<void>;
  setLangLocal: (l: Lang) => void;
  snack: (msg: string, action?: { label: string; fn: () => void }) => void;
  snackState: Snack;
  sheet: Sheet;
  openSheet: (title: string, body: ReactNode) => void;
  closeSheet: () => void;
  // lookups
  unitOf: (id: string) => { u?: Unit; p?: Property };
  occupant: (unitId: string) => Tenant | undefined;
  active: Tenant[];
  entriesOf: (tid: string) => Entry[];
  unitLabel: (x: Tenant) => string;
};

const C = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(C);
  if (!c) throw new Error("useApp outside provider");
  return c;
};

// language chosen before sign-in lives in localStorage
const langSubs = new Set<() => void>();
const readLang = (): Lang => { try { const l = localStorage.getItem("roofly-lang"); return l === "en" ? "en" : "ne"; } catch { return "ne"; } };
const subLang = (f: () => void) => { langSubs.add(f); return () => { langSubs.delete(f); }; };
const writeLang = (l: Lang) => { try { localStorage.setItem("roofly-lang", l); } catch {} langSubs.forEach((f) => f()); };

const EMPTY: Data = { properties: [], units: [], tenants: [], entries: [] };

export function AppProvider({ children }: { children: ReactNode }) {
  const sb = useMemo(() => createClient(), []);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [data, setData] = useState<Data>(EMPTY);
  const localLang = useSyncExternalStore(subLang, readLang, () => "ne" as Lang);
  const [snackState, setSnack] = useState<Snack>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const snackT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const today = useMemo(() => todayBS(), []);

  const load = useCallback(async () => {
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { setProfile(null); setData(EMPTY); setReady(true); return; }
    setEmail(u.user.email || "");
    const [pr, ps, us, ts, es] = await Promise.all([
      sb.from("profiles").select("*").eq("id", u.user.id).maybeSingle(),
      sb.from("properties").select("*").order("created_at"),
      sb.from("units").select("*").order("sort"),
      sb.from("tenants").select("*").order("created_at"),
      sb.from("entries").select("*").order("created_at"),
    ]);
    setProfile((pr.data as Profile) || { id: u.user.id, name: "", phone: "", lang: readLang(), cal: "bs", onboarded: false });
    setData({ properties: (ps.data as Property[]) || [], units: (us.data as Unit[]) || [], tenants: (ts.data as Tenant[]) || [], entries: (es.data as Entry[]) || [] });
    setReady(true);
  }, [sb]);

  useEffect(() => {
    // first load from Supabase; state is only set after the network replies
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const { data: sub } = sb.auth.onAuthStateChange((ev: string) => { if (ev === "SIGNED_OUT") router.replace("/login"); });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lang: Lang = profile?.lang || localLang;
  const cal: Cal = profile?.cal || "bs";
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const t = useCallback((k: string, v?: Record<string, string | number>) => tr(lang, k, v), [lang]);
  const fd = useCallback((d: BSDate | null) => fdRaw(d, lang, cal, today), [lang, cal, today]);

  const saveProfile = useCallback(async (p: Partial<Profile>) => {
    if (!profile) return;
    const next = { ...profile, ...p };
    setProfile(next);
    await sb.from("profiles").upsert({ id: profile.id, name: next.name, phone: next.phone, lang: next.lang, cal: next.cal, onboarded: next.onboarded });
  }, [profile, sb]);
  const setLangLocal = (l: Lang) => writeLang(l);

  const snack = useCallback((msg: string, action?: { label: string; fn: () => void }) => {
    setSnack({ msg, action });
    if (snackT.current) clearTimeout(snackT.current);
    snackT.current = setTimeout(() => setSnack(null), action ? 6000 : 3200);
  }, []);

  const unitOf = useCallback((id: string) => {
    const u = data.units.find((z) => z.id === id);
    return { u, p: u ? data.properties.find((p) => p.id === u.property_id) : undefined };
  }, [data]);
  const active = useMemo(() => data.tenants.filter((x) => !x.ended_on), [data]);
  const occupant = useCallback((uid: string) => active.find((x) => x.unit_id === uid), [active]);
  const entriesOf = useCallback((tid: string) => data.entries.filter((e) => e.tenant_id === tid), [data]);
  const unitLabel = useCallback((x: Tenant) => {
    const { u, p } = unitOf(x.unit_id);
    if (!u || !p) return "";
    const n = data.units.filter((z) => z.property_id === p.id).length;
    return n > 1 ? `${u.name} · ${p.name}` : p.name;
  }, [unitOf, data]);

  const v: Ctx = {
    sb, ready, email, profile, data, lang, cal, today, t, fd, reload: load, saveProfile, setLangLocal,
    snack, snackState, sheet, openSheet: (title, body) => setSheet({ title, body }), closeSheet: () => setSheet(null),
    unitOf, occupant, active, entriesOf, unitLabel,
  };
  return <C.Provider value={v}>{children}</C.Provider>;
}
