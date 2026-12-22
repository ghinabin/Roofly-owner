"use client";
import { ReactNode, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "./AppProvider";
import { Icon, Logo } from "./Icon";

type Props = {
  title?: string;
  back?: boolean | string | (() => void);
  brand?: boolean;
  alwaysTitle?: boolean;
  topRight?: ReactNode;
  fab?: { label: string; icon: string; onClick: () => void } | null;
  tabs?: boolean;
  noTop?: boolean;
  children: ReactNode;
};

const TABS: [string, string, string][] = [
  ["/", "home", "tHome"],
  ["/rentals", "bld", "tRentals"],
  ["/money", "wallet", "tMoney"],
  ["/more", "grid", "tMore"],
];

export function Shell({ title, back, brand, alwaysTitle, topRight, fab, tabs, noTop, children }: Props) {
  const { t, snackState, sheet, closeSheet } = useApp();
  const router = useRouter();
  const path = usePathname();
  const main = useRef<HTMLElement>(null);
  const [sc, setSc] = useState(false);
  useEffect(() => {
    const m = main.current;
    if (!m) return;
    m.scrollTop = 0;
    const on = () => setSc(m.scrollTop > 36);
    m.addEventListener("scroll", on, { passive: true });
    return () => m.removeEventListener("scroll", on);
  }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") closeSheet(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [closeSheet]);

  const goBack = () => (typeof back === "function" ? back() : typeof back === "string" ? router.push(back) : window.history.length > 1 ? router.back() : router.push("/"));
  const showTabs = !!tabs;
  return (
    <div className="stage">
      <div className={"device" + (showTabs ? "" : " notabs") + (fab && showTabs ? " hasfab" : "") + (sheet ? " shon" : "")}>
        {!noTop && (
          <header className={"top" + (sc ? " sc" : "") + (alwaysTitle ? " always" : "") + (brand ? " brandtop" : "")}>
            {brand ? (
              <div className="hbrand"><Logo size={32} /><span>Roofly</span></div>
            ) : back ? (
              <button className="ib" type="button" onClick={goBack} aria-label={t("back")}><Icon n="back" /></button>
            ) : (
              <span className="sp" />
            )}
            {!brand && <p className="ttl" aria-hidden="true">{title}</p>}
            {topRight}
            {!brand && !topRight && <span className="sp" />}
          </header>
        )}
        <main ref={main} tabIndex={-1} className="fade">{children}</main>
        {fab && showTabs && (
          <div className="fabw" style={{ bottom: 92 }}>
            <button className="fab" type="button" onClick={fab.onClick}><Icon n={fab.icon} /><span>{fab.label}</span></button>
          </div>
        )}
        {showTabs && (
          <nav className="tabs">
            {TABS.map(([href, ic, k]) => (
              <Link key={href} className="tab" href={href} aria-current={path === href ? "page" : undefined}>
                <span className="pl"><Icon n={ic} /></span>
                {t(k)}
              </Link>
            ))}
          </nav>
        )}
        <div className={"scrim" + (sheet ? " on" : "")} hidden={!sheet} onClick={closeSheet} />
        {sheet && (
          <div className="sheet on" role="dialog" aria-modal="true" aria-labelledby="shT">
            <button className="hdl" type="button" onClick={closeSheet} aria-label={t("close")}><i /></button>
            <div className="shd">
              <h2 id="shT" tabIndex={-1}>{sheet.title}</h2>
              <button className="ib" type="button" onClick={closeSheet} aria-label={t("close")}><Icon n="x" /></button>
            </div>
            <div className="sbody">{sheet.body}</div>
          </div>
        )}
        <div className={"snack" + (snackState ? " on" : "")} role="status" aria-live="polite">
          {snackState && (
            <>
              <span className="sm">{snackState.msg}</span>
              {snackState.action && <button type="button" onClick={snackState.action.fn}>{snackState.action.label}</button>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function H1({ children, sub, sm }: { children: ReactNode; sub?: ReactNode; sm?: boolean }) {
  return (
    <>
      <h1 className={"lt" + (sm ? " sm" : "")} tabIndex={-1}>{children}</h1>
      {sub && <p className="sub">{sub}</p>}
    </>
  );
}

export function Loading() {
  return (
    <div className="stage"><div className="device notabs"><div className="loading"><Logo size={56} /></div></div></div>
  );
}
