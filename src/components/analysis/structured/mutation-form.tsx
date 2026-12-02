"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";

export type FieldOption = { value: string; label: string };
export type AnalysisField = {
  key: string; label: string; type?: "text" | "textarea" | "select" | "multi" | "date" | "number";
  options?: FieldOption[]; required?: boolean; optional?: boolean; min?: number; max?: number; revisionField?: string;
};

export function MutationForm({ endpoint, heading, submit, fields = [], defaults = {}, envelope = {}, fixed = {},
  after, className = "" }: {
  endpoint: string; heading?: string; submit: string; fields?: AnalysisField[];
  defaults?: Record<string, unknown>; envelope?: Record<string, unknown>; fixed?: Record<string, unknown>;
  after?: string; className?: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ text: string; error: boolean }>();
  const [pending, setPending] = useState(false);
  const retry = useRef<{ key: string; id: string } | null>(null);
  return <form className={`space-y-2 ${className}`} onSubmit={async (event) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const data = Object.fromEntries(fields.flatMap((field): [string, unknown][] => {
      const value = String(values.get(field.key) ?? "").trim();
      if (field.revisionField) {
        const [id, revision] = value.split(":");
        return [[field.key, id || null], [field.revisionField, revision ? Number(revision) : null]];
      }
      return [[field.key, field.type === "multi" ? values.getAll(field.key)
        : !value && field.optional ? null : field.type === "number" ? Number(value) : value]];
    }));
    const payload = { ...envelope, change: { ...fixed, ...(fields.length ? { data: { ...(fixed.data as Record<string, unknown> | undefined), ...data } } : {}) } };
    const key = JSON.stringify(payload);
    if (retry.current?.key !== key) retry.current = { key, id: crypto.randomUUID() };
    setPending(true);
    setMessage(undefined);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, requestId: retry.current.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to save.");
      retry.current = null;
      if (after) router.push(after.replace("{id}", String(result.session_id ?? result.judgment_id)));
      else setMessage({ text: "Saved.", error: false });
      router.refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Unable to save.", error: true });
    } finally { setPending(false); }
  }}>
    {heading && <h3 className="font-semibold text-stone-100">{heading}</h3>}
    <fieldset className="grid gap-2 sm:grid-cols-2" disabled={pending}>
      {fields.map((field) => <label key={field.key} className={`min-w-0 text-xs text-stone-300 ${field.type === "textarea" ? "sm:col-span-2" : ""}`}>
        {field.label}
        {field.type === "textarea" ? <textarea name={field.key} className="field mt-1 min-h-16" defaultValue={String(defaults[field.key] ?? "")}
          required={field.required} maxLength={field.max} minLength={field.min} />
          : field.type === "select" || field.type === "multi" ? <select name={field.key} className="field mt-1"
            defaultValue={field.type === "multi" ? (defaults[field.key] as string[] | undefined) ?? [] : String(defaults[field.key] ?? "")}
            multiple={field.type === "multi"} required={field.required}>
            {field.type === "select" && <option value="">Select</option>}
            {field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          : <input name={field.key} className="field mt-1" type={field.type ?? "text"} required={field.required}
            defaultValue={String(defaults[field.key] ?? "")} maxLength={field.max}
            {...(field.type === "number" ? { min: field.min, max: field.max } : { minLength: field.min })} />}
      </label>)}
    </fieldset>
    <button className="citem-button" type="submit" disabled={pending}>{pending ? "Saving…" : submit}</button>
    {message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-red-300" : "text-sm text-stone-300"}>{message.text}</p>}
  </form>;
}
