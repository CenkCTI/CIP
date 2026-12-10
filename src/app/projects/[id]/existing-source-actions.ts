"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { existingSourceMetadataSchema, existingSourceAttachmentSchema, attachmentIdentitySchema, attachmentMime } from "@/lib/collection/existing-source-schema";

type Result = { error?: string; success?: string; assetId?: string; path?: string; token?: string };

function refresh(projectId: string, sourceId: string) {
  revalidatePath(`/projects/${projectId}/collection`);
  revalidatePath(`/projects/${projectId}/sources`);
  revalidatePath(`/projects/${projectId}/sources/${sourceId}`);
}

export async function editCollectedSource(projectId: string, sourceId: string, input: unknown): Promise<Result> {
  const parsed = existingSourceMetadataSchema.safeParse(input);
  const identity = attachmentIdentitySchema.shape.source_id.safeParse(sourceId);
  if (!parsed.success || !identity.success) return { error: "Geçersiz kaynak bilgileri." };
  try {
    const { supabase, projectId: pid } = await requireOwnedProject(projectId);
    const { data, error } = await supabase.from("sources").update(parsed.data)
      .eq("project_id", pid).eq("id", sourceId).is("archived_at", null).select("id").single();
    if (error || !data) return { error: "Kaynak güncellenemedi." };
    refresh(pid, sourceId);
    return { success: "Kaynak bilgileri güncellendi." };
  } catch { return { error: "Investigation bulunamadı." }; }
}

export async function prepareExistingSourceAttachment(projectId: string, input: unknown): Promise<Result> {
  const parsed = existingSourceAttachmentSchema.safeParse(input);
  if (!parsed.success) return { error: "Yalnızca geçerli PDF, TXT veya JSON dosyaları (en fazla 50 MB) eklenebilir." };
  const file = parsed.data;
  try {
    const { supabase, user, projectId: pid } = await requireOwnedProject(projectId);
    const { data: source, error: sourceError } = await supabase.from("sources").select("id")
      .eq("project_id", pid).eq("id", file.source_id).is("archived_at", null).single();
    if (sourceError || !source) return { error: "Kaynak bulunamadı." };
    const assetId = randomUUID();
    const extension = file.file_name.slice(file.file_name.lastIndexOf(".")).toLowerCase();
    const path = `${user.id}/${pid}/${source.id}/${assetId}${extension}`;
    const mime = attachmentMime(file.file_name);
    const { error } = await supabase.from("source_assets").insert({
      id: assetId, project_id: pid, source_id: source.id, asset_role: "ORIGINAL",
      state: "PENDING", original_filename: file.file_name, mime_type: mime,
      size_bytes: file.file_size, sha256: file.sha256, storage_path: path, created_by: user.id,
    });
    if (error) return { error: "Dosya kaydı oluşturulamadı." };
    const signed = await supabase.storage.from("source-assets").createSignedUploadUrl(path);
    if (signed.error || !signed.data?.token) {
      await supabase.from("source_assets").delete().eq("project_id", pid).eq("source_id", source.id).eq("id", assetId).eq("state", "PENDING");
      return { error: "Güvenli yükleme URL'si oluşturulamadı." };
    }
    return { success: "Yükleme hazır.", assetId, path, token: signed.data.token };
  } catch { return { error: "Dosya yüklemesi hazırlanamadı." }; }
}

export async function finalizeExistingSourceAttachment(projectId: string, input: unknown): Promise<Result> {
  const parsed = attachmentIdentitySchema.safeParse(input);
  if (!parsed.success) return { error: "Geçersiz dosya kimliği." };
  const { source_id, asset_id } = parsed.data;
  try {
    const { supabase, user, projectId: pid } = await requireOwnedProject(projectId);
    const { data: asset, error } = await supabase.from("source_assets").select("*")
      .eq("project_id", pid).eq("source_id", source_id).eq("id", asset_id)
      .eq("created_by", user.id).eq("asset_role", "ORIGINAL").eq("state", "PENDING").single();
    if (error || !asset || !String(asset.storage_path).startsWith(`${user.id}/${pid}/${source_id}/${asset_id}.`)) return { error: "Bekleyen dosya bulunamadı." };
    const downloaded = await supabase.storage.from("source-assets").download(asset.storage_path);
    if (downloaded.error || !downloaded.data || downloaded.data.size !== Number(asset.size_bytes) || downloaded.data.size > 50 * 1024 * 1024) return { error: "Yüklenen dosya boyutu doğrulanamadı." };
    const bytes = Buffer.from(await downloaded.data.arrayBuffer());
    if (createHash("sha256").update(bytes).digest("hex") !== asset.sha256) return { error: "Dosya SHA-256 doğrulaması başarısız." };
    try {
      if (asset.mime_type === "application/pdf") {
        if (bytes.subarray(0, 5).toString() !== "%PDF-") throw new Error();
      } else {
        const value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        if (value.includes("\u0000")) throw new Error();
        if (asset.mime_type === "application/json") JSON.parse(value);
      }
    } catch { return { error: "Dosya içeriği belirtilen biçimle uyumlu değil." }; }
    const saved = await supabase.from("source_assets").update({ state: "READY", ready_at: new Date().toISOString() })
      .eq("project_id", pid).eq("source_id", source_id).eq("id", asset_id).eq("state", "PENDING").select("id").single();
    if (saved.error || !saved.data) return { error: "Dosya tamamlanamadı." };
    refresh(pid, source_id);
    return { success: "Dosya mevcut kaynağa eklendi.", assetId: asset_id };
  } catch { return { error: "Dosya doğrulanamadı." }; }
}

export async function cancelExistingSourceAttachment(projectId: string, input: unknown): Promise<Result> {
  const parsed = attachmentIdentitySchema.safeParse(input);
  if (!parsed.success) return { error: "Geçersiz dosya kimliği." };
  const { source_id, asset_id } = parsed.data;
  try {
    const { supabase, user, projectId: pid } = await requireOwnedProject(projectId);
    // Claim only a pending attachment; never delete an existing source or a READY file.
    const { data: asset, error } = await supabase.from("source_assets").update({ state: "FAILED" })
      .eq("project_id", pid).eq("source_id", source_id).eq("id", asset_id)
      .eq("created_by", user.id).eq("asset_role", "ORIGINAL").eq("state", "PENDING")
      .select("storage_path").maybeSingle();
    if (error || !asset) return { error: "Bekleyen dosya bulunamadı." };
    if (!String(asset.storage_path).startsWith(`${user.id}/${pid}/${source_id}/${asset_id}.`)) return { error: "Geçersiz dosya yolu." };
    const removed = await supabase.storage.from("source-assets").remove([asset.storage_path]);
    if (removed.error) return { error: "Başarısız dosyanın Storage temizliği tamamlanamadı." };
    const deleted = await supabase.from("source_assets").delete().eq("project_id", pid).eq("source_id", source_id).eq("id", asset_id).eq("state", "FAILED");
    if (deleted.error) return { error: "Başarısız dosya kaydı temizlenemedi." };
    refresh(pid, source_id);
    return { success: "Yalnızca başarısız dosya temizlendi." };
  } catch { return { error: "Dosya temizliği başarısız." }; }
}
