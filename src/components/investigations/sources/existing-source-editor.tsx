"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { sourceTypes } from "@/lib/sources/schema";
import { attachmentMime } from "@/lib/collection/existing-source-schema";
import { editCollectedSource, prepareExistingSourceAttachment, finalizeExistingSourceAttachment, cancelExistingSourceAttachment } from "@/app/projects/[id]/existing-source-actions";

type Row = Record<string, unknown>;
const s = (value: unknown) => String(value ?? "");

export function ExistingSourceEditor({ projectId, source }: { projectId: string; source: Row }) {
  const router = useRouter();
  const sourceId = s(source.id);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ success?: string; error?: string }>({});
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [open, setOpen] = useState(false);
  const date = source.published_at ? new Date(s(source.published_at)) : null;
  const published = date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : "";
  async function save(form: FormData) {
    setBusy(true); setStatus({});
    try {
      const result = await editCollectedSource(projectId, sourceId, {
        title: form.get("title"), source_type: form.get("source_type"), publisher: form.get("publisher"),
        url: form.get("url"), published_at: form.get("published_at"), description: form.get("description"),
        collection_rationale: form.get("collection_rationale"),
      });
      setStatus(result); if (!result.error) router.refresh();
    } catch { setStatus({ error: "Kaynak bilgileri kaydedilemedi." }); }
    finally { setBusy(false); }
  }
  async function attach() {
    if (!file || busy) return;
    const mime = attachmentMime(file.name);
    if (!mime || !file.size || file.size > 50 * 1024 * 1024) {
      setStatus({ error: "PDF, TXT veya JSON seçin (en fazla 50 MB)." }); return;
    }
    setBusy(true); setStatus({});
    let assetId: string | undefined;
    let completed = false;
    try {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      const prepared = await prepareExistingSourceAttachment(projectId, { source_id: sourceId, file_name: file.name, file_size: file.size, sha256 });
      if (prepared.error || !prepared.assetId || !prepared.path || !prepared.token) throw new Error(prepared.error || "Yükleme hazırlanamadı.");
      assetId = prepared.assetId;
      const uploaded = await createClient().storage.from("source-assets").uploadToSignedUrl(prepared.path, prepared.token, file, { contentType: mime, upsert: false });
      if (uploaded.error) throw new Error(uploaded.error.message);
      const result = await finalizeExistingSourceAttachment(projectId, { source_id: sourceId, asset_id: assetId });
      if (result.error) throw new Error(result.error);
      completed = true;
      setFile(null); setInputKey(key => key + 1);
      let message = result.success || "Dosya eklendi.";
      if (mime === "application/pdf") {
        try {
          const response = await fetch(`/api/projects/${projectId}/ai/processing/index`, {
            method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sourceId, assetId }),
          });
          const payload = await response.json() as { indexed?: { chunks: number }[] };
          message += response.ok && payload.indexed?.some(item => item.chunks > 0) ? " PDF index hazır." : " PDF index doğrulanmadı; dosya saklandı.";
        } catch { message += " PDF index oluşturulamadı; dosya saklandı."; }
      }
      setStatus({ success: message });
      router.push(`/projects/${projectId}/sources/${sourceId}?asset=${assetId}`);
      router.refresh();
    } catch (error) {
      let message = error instanceof Error ? error.message : "Dosya eklenemedi.";
      if (assetId && !completed) {
        try {
          const cleanup = await cancelExistingSourceAttachment(projectId, { source_id: sourceId, asset_id: assetId });
          if (cleanup.error) message += " " + cleanup.error;
        } catch { message += " Dosya temizliği doğrulanamadı."; }
      }
      setStatus({ error: message });
    } finally { setBusy(false); }
  }
  if (source.archived_at) return null;
  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-stone-100">Kaynak yönetimi</h2>
        <button type="button" className="citem-button-ghost" onClick={() => setOpen(value => !value)} aria-expanded={open}>
          {open ? "Düzenlemeyi kapat" : "Kaynağı düzenle"}
        </button>
      </div>
      {open && <form action={save} className="grid gap-3 md:grid-cols-2">
        <label className="text-sm text-stone-300">Başlık<input required maxLength={240} name="title" defaultValue={s(source.title)} className="field mt-1" /></label>
        <label className="text-sm text-stone-300">Kaynak türü<select name="source_type" defaultValue={s(source.source_type)} className="field mt-1">{sourceTypes.map(type => <option key={type}>{type}</option>)}</select></label>
        <label className="text-sm text-stone-300">Yayıncı<input maxLength={240} name="publisher" defaultValue={s(source.publisher)} className="field mt-1" /></label>
        <label className="text-sm text-stone-300">Orijinal URL<input type="url" maxLength={2048} name="url" defaultValue={s(source.url)} className="field mt-1" /></label>
        <label className="text-sm text-stone-300">Yayın tarihi<input type="date" name="published_at" defaultValue={published} className="field mt-1" /></label>
        <label className="text-sm text-stone-300 md:col-span-2">Toplama gerekçesi<textarea name="collection_rationale" maxLength={4000} defaultValue={s(source.collection_rationale)} className="field mt-1" /></label>
        <label className="text-sm text-stone-300 md:col-span-2">Açıklama<textarea name="description" maxLength={10000} defaultValue={s(source.description)} className="field mt-1" /></label>
        <button type="submit" className="citem-button" disabled={busy}>Kaydet</button>
      </form>}
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 grow text-sm text-stone-300">Mevcut kaynağa dosya ekle (PDF, TXT, JSON · 50 MB)
          <input key={inputKey} type="file" accept=".pdf,.txt,.json,application/pdf,text/plain,application/json" className="field mt-1" disabled={busy} onChange={event => setFile(event.currentTarget.files?.[0] ?? null)} />
        </label>
        <button type="button" className="citem-button" disabled={!file || busy} onClick={() => void attach()}>{busy ? "İşleniyor…" : "Dosyayı ekle"}</button>
      </div>
      <p className="text-xs text-stone-500">Kaynak kimliği, mevcut dosyalar, notlar, claim ve collection bağlantıları korunur.</p>
      {status.error && <p role="alert" className="text-sm text-red-300">{status.error}</p>}
      {status.success && <p role="status" className="text-sm text-green-300">{status.success}</p>}
    </section>
  );
}
