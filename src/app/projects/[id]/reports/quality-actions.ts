"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

const scope = z
  .object({
    project: z.string().uuid(),
    report: z.string().uuid(),
    version: z.string().uuid(),
  })
  .strict();
const fingerprint = z.string().regex(/^[0-9a-f]{64}$/);
const review = scope.extend({
  fingerprint,
  decision: z.enum(["APPROVE", "REQUEST_CHANGES"]),
  accepted: z.array(z.string().max(200)).max(500),
  reason: z.string().trim().min(1).max(2000),
});
const publish = scope.extend({ fingerprint });
const fail = () => ({
  ok: false as const,
  error: "Review unavailable or changed. Reload the version and review again.",
});
export async function readQuality(input: unknown) {
  const x = scope.safeParse(input);
  if (!x.success) return fail();
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("read_report_quality_v1", {
    p: x.data.project,
    r: x.data.report,
    v: x.data.version,
  });
  return error || !data
    ? fail()
    : { ok: true as const, quality: data as Quality };
}
export type Finding = {
  id: string;
  severity: "BLOCK" | "REVIEW" | "ADVISORY";
  category: string;
  message: string;
};
export type Quality = {
  fingerprint: string;
  findings: Finding[];
  status: string;
  review: null | { decision: string; rationale: string; fingerprint: string };
};
export async function recordQuality(input: unknown) {
  const x = review.safeParse(input);
  if (!x.success) return fail();
  const { supabase } = await requireUser();
  const a = x.data;
  const { data, error } = await supabase.rpc("review_report_version_v1", {
    p: a.project,
    r: a.report,
    v: a.version,
    expected: a.fingerprint,
    decision: a.decision,
    accepted_ids: a.accepted,
    reason: a.reason,
  });
  return error || !data
    ? fail()
    : { ok: true as const, quality: data as Quality };
}
export async function publishQuality(input: unknown) {
  const x = publish.safeParse(input);
  if (!x.success) return fail();
  const { supabase } = await requireUser();
  const a = x.data;
  const { error } = await supabase.rpc("publish_reviewed_report_v1", {
    p: a.project,
    r: a.report,
    v: a.version,
    expected: a.fingerprint,
  });
  if (error) return fail();
  revalidatePath(`/projects/${a.project}/reports/${a.report}`);
  return { ok: true as const };
}
