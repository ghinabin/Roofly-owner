"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { Field } from "@/components/Form";
import { Logo } from "@/components/Icon";
import { enterDemo, hardGo } from "@/lib/demo-client";

export default function Login() {
  const { sb, t, lang, setLangLocal, reload } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const google = async () => {
    setErr("");
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } });
    if (error) setErr(t("loginErr"));
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr(t("emailBad")); return; }
    setBusy(true); setErr("");
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setBusy(false);
    if (error) setErr(error.message.includes("rate") ? t("tooMany") : t("loginErr"));
    else setSent(true);
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) { setErr(t("codeBad")); return; }
    await reload();
    router.replace("/");
  };

  return (
    <div className="stage">
      <div className="device notabs">
        <main>
          <div className="login">
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <div className="seg sm" role="group" aria-label="Language / भाषा" style={{ background: "rgba(255,255,255,.12)" }}>
                <button type="button" aria-pressed={lang === "ne"} onClick={() => setLangLocal("ne")} lang="ne">नेपाली</button>
                <button type="button" aria-pressed={lang === "en"} onClick={() => setLangLocal("en")}>English</button>
              </div>
            </div>
            <div className="lhead">
              <Logo size={64} />
              <h1>Roofly</h1>
              <p>{t("loginTag")}</p>
            </div>
            <div className="lcard">
              {err && <p className="errbox" role="alert">{err}</p>}
              {!sent ? (
                <>
                  <button className="btn google" type="button" onClick={google}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.4 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z"/><path fill="#EA4335" d="M12 4.6c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 6.6 9 4.6 12 4.6z"/></svg>
                    {t("withGoogle")}
                  </button>
                  <div className="ordiv">{t("orEmail")}</div>
                  <form onSubmit={send} noValidate>
                    <Field id="em" label={t("email")} type="email" inputMode="email" autoComplete="email" value={email} onChange={setEmail} />
                    <button className="btn" type="submit" disabled={busy}>{t("sendCode")}</button>
                  </form>
                  <div className="ordiv">{t("orDemo")}</div>
                  <button className="btn gh" type="button" onClick={() => { enterDemo(); hardGo("/"); }}>{t("tryDemo")}</button>
                  <p className="small" style={{ margin: "8px 0 0", textAlign: "center" }}>{t("tryDemoS")}</p>
                </>
              ) : (
                <form onSubmit={verify} noValidate>
                  <p className="small" style={{ marginTop: 0 }}>{t("codeSent", { e: email })}</p>
                  <Field id="otp" label={t("otpLabel")} inputMode="numeric" autoComplete="one-time-code" className="otp" maxLength={8} value={code} onChange={setCode} autoFocus />
                  <button className="btn" type="submit" disabled={busy || code.length < 6}>{t("verify")}</button>
                  <button className="btn tx" type="button" onClick={() => { setSent(false); setCode(""); }}>{t("changeEmail")}</button>
                </form>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
