"use client";

import type { ReactNode } from "react";
import { formatDay, storeDay } from "@/lib/dates";

const fieldClass = (warning?: string, highlight?: boolean, disabled?: boolean) =>
  `w-full rounded-md border bg-white px-2.5 py-2 text-base text-slate-900 outline-none ring-[#0c2340]/30 placeholder:text-stone-400 focus:ring-2 sm:text-sm ${
    warning ? "border-amber-500" : highlight ? "border-amber-400 bg-amber-50" : "border-stone-300"
  } ${disabled ? "bg-stone-100 text-stone-500" : ""}`;

function isNaText(value: string) {
  const text = value.trim().toUpperCase();
  return text === "N/A" || text === "NA";
}

function shownValue(type: string, value: string, disabled?: boolean) {
  if (isNaText(value) || (disabled && value.trim() === "")) return "N/A";
  if (type === "date") return formatDay(value);
  return value;
}

function shownType(type: string) {
  if (type === "date") return "text";
  return type;
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  warning,
  highlight,
  list,
  type = "text",
  placeholder,
  disabled,
  uppercase = true,
  transform,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  warning?: string;
  highlight?: boolean;
  list?: string;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  uppercase?: boolean;
  transform?: (value: string) => string;
  className?: string;
}) {
  const inputType = shownType(type);
  const inputValue = shownValue(type, value, disabled);
  const commit = (raw: string) => (type === "date" ? storeDay(raw) : raw);
  return (
    <label className={`block min-w-0 ${className || ""}`}>
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <input
        disabled={disabled}
        list={list}
        type={inputType}
        inputMode={type === "date" ? "numeric" : undefined}
        placeholder={placeholder ?? (type === "date" ? "dd/mm/yyyy" : `Enter ${label.toLowerCase()}`)}
        value={inputValue}
        autoCapitalize={uppercase && inputType === "text" && type !== "date" ? "characters" : "off"}
        onChange={(event) => onChange(commit(event.target.value))}
        onBlur={(event) => {
          if (disabled) return;
          const raw = event.target.value.trim();
          const next = type === "date" ? storeDay(raw) : transform ? transform(raw) : uppercase && inputType === "text" ? raw.toLocaleUpperCase("en-PH") : raw;
          if (next !== value) onChange(next);
        }}
        className={fieldClass(warning, highlight, disabled)}
      />
      {hint ? <span className="mt-1 block text-[11px] leading-4 text-slate-500">{hint}</span> : null}
      {warning ? <span className="mt-1 block text-[11px] font-medium leading-4 text-amber-800">{warning}</span> : null}
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  highlight,
  hint,
  disabled,
  placeholder,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  highlight?: boolean;
  hint?: string;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={`block min-w-0 ${className || ""}`}>
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      {disabled ? (
        <input disabled value="N/A" className={fieldClass(undefined, highlight, true)} />
      ) : (
        <select value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass(undefined, highlight)}>
          {options.map((option) => (
            <option key={option.value || "blank"} value={option.value}>
              {option.value ? option.label : placeholder ?? `Select ${label.toLowerCase()}`}
            </option>
          ))}
        </select>
      )}
      {hint ? <span className="mt-1 block text-[11px] text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function AreaField({
  label,
  value,
  onChange,
  hint,
  placeholder,
  highlight,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  placeholder?: string;
  highlight?: boolean;
  disabled?: boolean;
}) {
  const shown = disabled && (value.trim() === "" || isNaText(value)) ? "N/A" : isNaText(value) ? "N/A" : value;
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <textarea
        disabled={disabled}
        value={shown}
        placeholder={placeholder ?? `Enter ${label.toLowerCase()}`}
        rows={3}
        onChange={(event) => onChange(event.target.value)}
        onBlur={(event) => {
          if (disabled) return;
          onChange(event.target.value.trim().toLocaleUpperCase("en-PH"));
        }}
        className={fieldClass(undefined, highlight, disabled)}
      />
      {hint ? <span className="mt-1 block text-[11px] text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function NaToggle({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-slate-800 bg-slate-800 text-white" : "border-stone-300 bg-white text-slate-700"}`}
    >
      {on ? "Filled with N/A — tap to clear" : label}
    </button>
  );
}

export function SectionCard({
  id,
  title,
  action,
  highlight,
  children,
}: {
  id?: string;
  title: string;
  action?: ReactNode;
  highlight?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`rounded-xl border bg-white p-4 shadow-sm ${highlight ? "border-amber-300" : "border-stone-200"}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl text-[#0c2340]">{title}</h2>
          {highlight ? <p className="mt-1 text-sm text-amber-900">Returning clients usually change this part. Please review it.</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export const primaryButton = "rounded-md bg-[#0c2340] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#16365c] disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButton = "rounded-md border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-stone-50 disabled:opacity-50";
export const quietButton = "rounded-md px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-stone-100";
