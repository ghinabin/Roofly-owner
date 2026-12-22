"use client";
import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "./AppProvider";
import { Loading } from "./Shell";

/** Shows children only for signed-in owners who finished setup. */
export function Gate({ children, allowSetup }: { children: ReactNode; allowSetup?: boolean }) {
  const { ready, profile } = useApp();
  const router = useRouter();
  const need = !ready ? null : !profile ? "/login" : !profile.onboarded && !allowSetup ? "/welcome" : null;
  useEffect(() => { if (need) router.replace(need); }, [need, router]);
  if (!ready || need) return <Loading />;
  return <>{children}</>;
}
