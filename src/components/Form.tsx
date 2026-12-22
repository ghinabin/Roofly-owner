"use client";
import { ReactNode } from "react";
import { useApp } from "./AppProvider";

type FieldProps = {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  inputMode?: "numeric" | "text" | "tel" | "email";
  pre?: string;
  help?: ReactNode;
  error?: string;
  optional?: boolean;
  placeholder?: string;
  className?: string;
  maxLength?: number;
  autoComplete?: string;
  autoFocus?: boolean;
};
export function Field(p: FieldProps) {
  const { t } = useApp();
  const input = (
    <input
      className={"inp" + (p.className ? " " + p.className : "")}
      id={p.id}
      name={p.id}
      type={p.type || "text"}
      inputMode={p.inputMode}
      value={p.value}
      placeholder={p.placeholder}
      maxLength={p.maxLength}
      autoComplete={p.autoComplete || "off"}
      autoFocus={p.autoFocus}
      aria-invalid={p.error ? true : undefined}
      aria-describedby={`${p.id}-h ${p.id}-e`}
      onChange={(e) => p.onChange(e.target.value)}
    />
  );
  return (
    <div className="fld">
      <label htmlFor={p.id}>
        {p.label}
        {p.optional && <span className="small"> ({t("optional")})</span>}
      </label>
      {p.pre ? <div className="pre"><span>{p.pre}</span>{input}</div> : input}
      {p.help ? <p className="help" id={`${p.id}-h`}>{p.help}</p> : <span id={`${p.id}-h`} hidden />}
      <p className="err" id={`${p.id}-e`} role="alert">{p.error || ""}</p>
    </div>
  );
}

export function Chips<T extends string>({ name, legend, options, value, onChange }: { name: string; legend: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips">
        {options.map(([v, l]) => (
          <label className="chip" key={v}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span>{l}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Stepline({ names, cur }: { names: string[]; cur: number }) {
  const { t } = useApp();
  return (
    <div className="stepline" aria-label={t("stepOf", { a: cur, b: names.length })}>
      {names.map((n, i) => (
        <div key={n} className={i < cur ? "on" : ""}><i /><small>{n}</small></div>
      ))}
    </div>
  );
}

export const num = (s: string) => Number(String(s).replace(/[^0-9]/g, "")) || 0;
