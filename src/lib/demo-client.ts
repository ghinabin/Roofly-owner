// Demo mode: a stand-in for the Supabase client that keeps everything in this browser (localStorage).
// It supports exactly the calls the app makes, so every screen behaves as it will with the real database.
// No sign-in, nothing leaves the device. Leaving demo mode deletes the demo data.

type Row = Record<string, unknown>;
type DB = Record<string, Row[]> & { _rc?: unknown };
const KEY = "roofly-demo-db";
export const DEMO_COOKIE = "roofly-demo";
const UID = "00000000-0000-4000-8000-00000000d3e0";
const USER = { id: UID, email: "demo@roofly.local", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };

const DEF: Record<string, Row> = {
  profiles: { name: "", phone: "", lang: "ne", cal: "bs", onboarded: false },
  properties: { area: "", def_rate: 13, def_charges: [] },
  units: { sort: 0 },
  tenants: { phone: "", lang: "ne", due: "1", notice_days: 35, deposit: 0, rate: 0, opening_reading: null, charges: [], rent_changes: [], ended_on: null, charged_to: null },
  entries: { period: null, method: null, receipt_no: null, note: null, deleted_at: null, deleted_reason: null, created_by_name: null },
};

function load(): DB {
  try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); if (j) return j; } catch {}
  return { profiles: [], properties: [], units: [], tenants: [], entries: [], counters: [] };
}
function save(db: DB) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
let seq = 0;
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const stamp = () => new Date(Date.now() + seq++).toISOString();

type Filter = (r: Row) => boolean;
class Query implements PromiseLike<{ data: unknown; error: unknown }> {
  private filters: Filter[] = [];
  private op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
  private payload: Row | Row[] | null = null;
  private orderBy: string | null = null;
  private mode: "many" | "single" | "maybe" = "many";
  constructor(private table: string) {}
  select() { return this; }
  insert(v: Row | Row[]) { this.op = "insert"; this.payload = v; return this; }
  upsert(v: Row | Row[]) { this.op = "upsert"; this.payload = v; return this; }
  update(v: Row) { this.op = "update"; this.payload = v; return this; }
  delete() { this.op = "delete"; return this; }
  eq(k: string, v: unknown) { this.filters.push((r) => r[k] === v); return this; }
  in(k: string, vs: unknown[]) { this.filters.push((r) => vs.includes(r[k])); return this; }
  order(k: string) { this.orderBy = k; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  private run(): { data: unknown; error: unknown } {
    const db = load();
    const rows = (db[this.table] ||= []);
    const match = (r: Row) => this.filters.every((f) => f(r));
    let out: Row[] = [];
    if (this.op === "select") {
      out = rows.filter(match);
      if (this.orderBy) { const k = this.orderBy; out = [...out].sort((a, b) => String(a[k] ?? "").localeCompare(String(b[k] ?? ""), undefined, { numeric: true })); }
    } else if (this.op === "insert" || this.op === "upsert") {
      for (const it of Array.isArray(this.payload) ? this.payload : [this.payload!]) {
        const ex = this.op === "upsert" ? rows.find((r) => r.id === it.id) : undefined;
        if (ex) { Object.assign(ex, it); out.push(ex); continue; }
        if (this.table === "tenants" && it.unit_id && rows.some((r) => r.unit_id === it.unit_id && !r.ended_on))
          return { data: null, error: { message: "unit already has a tenant" } };
        const r: Row = { ...(DEF[this.table] || {}), id: uuid(), owner_id: UID, created_at: stamp(), ...it };
        if (this.table === "tenants") r.token = uuid().replace(/-/g, "");
        rows.push(r); out.push(r);
      }
    } else if (this.op === "update") {
      out = rows.filter(match); out.forEach((r) => Object.assign(r, this.payload));
    } else {
      const gone = rows.filter(match);
      db[this.table] = rows.filter((r) => !match(r));
      // cascades, as in the real database
      const ids = new Set(gone.map((r) => r.id));
      if (this.table === "properties") db.units = db.units.filter((u) => !ids.has(u.property_id));
      if (this.table === "tenants") db.entries = db.entries.filter((e) => !ids.has(e.tenant_id));
    }
    if (this.op !== "select") save(db);
    if (this.mode === "single") return out.length ? { data: out[0], error: null } : { data: null, error: { message: "no rows" } };
    if (this.mode === "maybe") return { data: out[0] ?? null, error: null };
    return { data: out, error: null };
  }
  then<A = { data: unknown; error: unknown }, B = never>(ok?: ((v: { data: unknown; error: unknown }) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.run()).then(ok, bad);
  }
}

export function createDemoClient() {
  const listeners = new Set<(ev: string) => void>();
  return {
    from: (t: string) => new Query(t),
    rpc: async (fn: string, args: { p_year: number }) => {
      if (fn !== "next_receipt") return { data: null, error: { message: "unknown rpc" } };
      const db = load();
      const c = ((db._rc as Record<string, number>) ||= {});
      c[args.p_year] = (c[args.p_year] || 0) + 1;
      db._rc = c; save(db);
      return { data: `${args.p_year}-${String(c[args.p_year]).padStart(4, "0")}`, error: null };
    },
    auth: {
      getUser: async () => ({ data: { user: USER }, error: null }),
      getClaims: async () => ({ data: { claims: { sub: UID } }, error: null }),
      signOut: async () => { leaveDemo(); listeners.forEach((f) => f("SIGNED_OUT")); return { error: null }; },
      onAuthStateChange: (f: (ev: string) => void) => { listeners.add(f); return { data: { subscription: { unsubscribe: () => listeners.delete(f) } } }; },
      signInWithOAuth: async () => ({ error: null }),
      signInWithOtp: async () => ({ error: null }),
      verifyOtp: async () => ({ error: null }),
    },
  };
}

export const isDemo = () => typeof document !== "undefined" && document.cookie.split("; ").some((c) => c === DEMO_COOKIE + "=1");
export function enterDemo() {
  document.cookie = `${DEMO_COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}
export function leaveDemo() {
  document.cookie = `${DEMO_COOKIE}=; path=/; max-age=0`;
  try { localStorage.removeItem(KEY); } catch {}
}

/** Full page load, so the app picks up the new data source (demo or real). */
export function hardGo(path: string) {
  window.location.href = path;
}
