import ICONS from "@/lib/icons.json";

const IC = ICONS as Record<string, string>;
export function Icon({ n, className }: { n: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC[n] || "" }} />
  );
}
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg className="brandmark" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="9" y="20" width="30" height="22" rx="6" fill="#4F46E5" />
      <path d="M5 23 24 7l19 16" fill="none" stroke="#C2410C" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m17.5 31 4.5 4.5 9-9.5" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function avClass(n: string) {
  let h = 0;
  for (const ch of String(n)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return "c" + (h % 6);
}
