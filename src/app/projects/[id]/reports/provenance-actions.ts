"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createVersionSchema, idSchema } from "@/lib/reports/versioning";

const scope = z.object({ projectId: idSchema, reportId: idSchema }).strict();
const counter = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const write = scope.extend({ draft: counter, generation: counter });
const link = write.extend({
  op: z.enum(["JUDGMENT", "SESSION"]),
  target: idSchema,
  pin: idSchema,
  purpose: z.enum([
    "SUPPORTING",
    "CONTRADICTING",
    "LIMITATION",
    "CONTEXT",
    "METHOD",
    "CITATION",
    "CHANGE_CONDITION",
  ]),
});
const mutation = z.discriminatedUnion("op", [
  link,
  write.extend({ op: z.literal("UNLINK"), target: idSchema }),
]);
const read = scope.extend({ versionId: idSchema.optional() });
const version = write.extend({
  versionNumber: counter,
  fields: createVersionSchema,
});

function failure(code?: string) {
  if (code === "40001") return { ok: false, error: "RELOAD_REQUIRED" } as const;
  if (code === "PGRST202" || code === "42883" || code === "42P01")
    return { ok: false, error: "PROVENANCE_UNAVAILABLE" } as const;
  if (code === "22023" || code === "23514")
    return { ok: false, error: "INVALID_OR_OVERSIZED" } as const;
  return { ok: false, error: "REPORT_OPERATION_FAILED" } as const;
}

async function owned({ projectId, reportId }: z.infer<typeof scope>) {
  const { supabase, user } = await requireUser();
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!project) return null;
  const { data: report } = await supabase
    .from("reports")
    .select("id")
    .eq("project_id", projectId)
    .eq("id", reportId)
    .maybeSingle();
  return report ? supabase : null;
}

export async function readReportBasis(input: unknown) {
  const parsed = read.safeParse(input);
  if (!parsed.success) return failure("22023");
  const x = parsed.data;
  const db = await owned(x);
  if (!db) return failure();
  const { data, error } = await db.rpc("read_report_basis_v1", {
    p: x.projectId,
    r: x.reportId,
    v: x.versionId ?? null,
  });
  if (error || !data) return failure(error?.code);
  return { ok: true, basis: data as Record<string, unknown> } as const;
}

export async function changeReportBasis(input: unknown) {
  const parsed = mutation.safeParse(input);
  if (!parsed.success) return failure("22023");
  const x = parsed.data;
  const db = await owned(x);
  if (!db) return failure();
  const { data, error } = await db.rpc("change_report_basis_v1", {
    p: x.projectId,
    r: x.reportId,
    d: x.draft,
    g: x.generation,
    op: x.op,
    target: x.target,
    pin: x.op === "UNLINK" ? null : x.pin,
    purpose_code: x.op === "UNLINK" ? null : x.purpose,
  });
  const receipt = z
    .object({ bindingId: idSchema, generation: counter })
    .safeParse(data);
  if (error || !receipt.success) return failure(error?.code);
  revalidatePath(`/projects/${x.projectId}/reports/${x.reportId}`);
  return { ok: true, ...receipt.data } as const;
}

// Call with the counters from the reviewed draft after flushing autosave.
// Never retry a conflict through the legacy unchecked path.
export async function createCheckedReportVersion(input: unknown) {
  const parsed = version.safeParse(input);
  if (!parsed.success) return failure("22023");
  const x = parsed.data;
  const db = await owned(x);
  if (!db) return failure();
  const { data, error } = await db.rpc("create_checked_report_version_v1", {
    p: x.projectId,
    r: x.reportId,
    d: x.draft,
    g: x.generation,
    expected_number: x.versionNumber,
    fields: x.fields,
  }).single();
  const saved = z
    .object({ id: idSchema, version_number: counter })
    .safeParse(data);
  if (error || !saved.success) return failure(error?.code);
  revalidatePath(`/projects/${x.projectId}/reports/${x.reportId}`);
  return {
    ok: true,
    versionId: saved.data.id,
    versionNumber: saved.data.version_number,
  } as const;
}
