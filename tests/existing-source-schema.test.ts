import { describe, expect, it } from "vitest";
import { attachmentMime, attachmentIdentitySchema, existingSourceAttachmentSchema, existingSourceMetadataSchema } from "@/lib/collection/existing-source-schema";

const source_id = "123e4567-e89b-42d3-a456-426614174000";
const file = { source_id, file_name: "report.pdf", file_size: 100, sha256: "a".repeat(64) };

describe("existing source attachments", () => {
  it.each([["report.pdf", "application/pdf"], ["note.TXT", "text/plain"], ["report.json", "application/json"]])("accepts %s", (file_name, mime) => {
    expect(existingSourceAttachmentSchema.safeParse({ ...file, file_name }).success).toBe(true);
    expect(attachmentMime(file_name)).toBe(mime);
  });
  it.each(["report.exe", "report.pdf.exe", "../report.pdf", "folder\\report.pdf"])("rejects unsafe filename %s", file_name => {
    expect(existingSourceAttachmentSchema.safeParse({ ...file, file_name }).success).toBe(false);
  });
  it("rejects invalid hashes, IDs and sizes", () => {
    expect(existingSourceAttachmentSchema.safeParse({ ...file, sha256: "invalid" }).success).toBe(false);
    expect(existingSourceAttachmentSchema.safeParse({ ...file, source_id: "bad" }).success).toBe(false);
    expect(existingSourceAttachmentSchema.safeParse({ ...file, file_size: 0 }).success).toBe(false);
    expect(existingSourceAttachmentSchema.safeParse({ ...file, file_size: 50 * 1024 * 1024 + 1 }).success).toBe(false);
  });
  it("does not accept client-supplied storage paths", () => {
    expect(attachmentIdentitySchema.safeParse({ source_id, asset_id: source_id, storage_path: "other/file.pdf" }).success).toBe(false);
  });
});
describe("existing source metadata", () => {
  const metadata = { title: "Research report", source_type: "VENDOR_REPORT", publisher: "Publisher", url: "https://example.com/report", published_at: "", description: "", collection_rationale: "Research" };
  it("validates normal edits and keeps absent dates nullable", () => {
    const result = existingSourceMetadataSchema.parse(metadata);
    expect(result.published_at).toBeNull();
    expect(result.url).toBe(metadata.url);
  });
  it("rejects untrusted URLs and modification of identity or analyst state", () => {
    expect(existingSourceMetadataSchema.safeParse({ ...metadata, url: "javascript:alert(1)" }).success).toBe(false);
    expect(existingSourceMetadataSchema.safeParse({ ...metadata, url: "https://user:pass@example.com" }).success).toBe(false);
    expect(existingSourceMetadataSchema.safeParse({ ...metadata, owner_id: source_id }).success).toBe(false);
    expect(existingSourceMetadataSchema.safeParse({ ...metadata, verification_state: "VERIFIED" }).success).toBe(false);
  });
});
