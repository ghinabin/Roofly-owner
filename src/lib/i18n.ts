import BASE from "./strings.json";
import APP from "./strings-app.json";
import type { Lang } from "./bs";

const S = { ...(BASE as Record<string, string[]>), ...(APP as Record<string, string[]>) };
export function tr(lang: Lang, key: string, v?: Record<string, string | number>): string {
  const e = S[key];
  let s = e ? (lang === "ne" ? e[1] || e[0] : e[0]) : key;
  if (v) for (const k in v) s = s.split("{" + k + "}").join(String(v[k]));
  return s;
}
