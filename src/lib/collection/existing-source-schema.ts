import { z } from "zod";
import { sourceSchema } from "@/lib/sources/schema";

export const existingSourceMetadataSchema = sourceSchema.pick({
  title: true, source_type: true, publisher: true, url: true, published_at: true, description: true,
}).extend({
  collection_rationale: z.string().trim().max(4000).transform(value => value || null),
}).strict();

export function attachmentMime(fileName: string) {
  const ext = fileName.toLowerCase().split(".").pop();
  return ext === "pdf" ? "application/pdf" : ext === "txt" ? "text/plain" : ext === "json" ? "application/json" : null;
}

export const existingSourceAttachmentSchema = z.object({
  source_id: z.string().uuid(),
  file_name: z.string().trim().min(1).max(255).refine(name => /\.(pdf|txt|json)$/i.test(name) && !/[\\/]/.test(name)),
  file_size: z.number().int().positive().max(50 * 1024 * 1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export const attachmentIdentitySchema = z.object({
  source_id: z.string().uuid(), asset_id: z.string().uuid(),
}).strict();
