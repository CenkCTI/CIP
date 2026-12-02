"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  actorSchema,
  campaignSchema,
  cveSchema,
  indicatorSchema,
  indicatorTypes,
  malwareSchema,
  normalizeIndicatorValue,
} from "@/lib/cti-schema";
import { getEnterpriseCatalog, lookupTechnique } from "@/lib/attack/catalog/server";
import { mappingInput } from "@/lib/attack/mapping-contract";
import { requireOwnedProject } from "@/lib/projects/ownership";
import {
  sourceClaimKinds,
  sourceClaimStances,
  type SourceClaimKind,
  type SourceClaimStance,
} from "@/lib/processing/source-claims";
import {
  annotationProcessingStates,
  mappingOrigins,
  processingDestinations,
  type AnnotationProcessingState,
  type MappingOrigin,
  type ProcessingActionState,
  type ProcessingDestination,
} from "@/lib/processing/types";

const uuid = z.string().uuid();
const destinationSchema = z.enum(processingDestinations);
const stateSchema = z.enum(annotationProcessingStates);
const mappingOriginSchema = z.enum(mappingOrigins);
const batchIndicatorCandidateSchema = z
  .array(
    z.object({
      observedValue: z.string().trim().min(1).max(4096),
      type: z.enum(indicatorTypes),
    }),
  )
  .min(1)
  .max(100);

const sourceClaimKindSchema = z.enum(sourceClaimKinds);
const sourceClaimStanceSchema = z.enum(sourceClaimStances);
const sourceClaimCreateSchema = z.object({
  claim_summary: z.string().trim().min(1).max(10000),
  claim_kind: sourceClaimKindSchema.default("OTHER"),
  stance: sourceClaimStanceSchema.default("ASSERTS"),
  source_qualifier: z.string().trim().max(1000).optional().default(""),
  mapping_origin: mappingOriginSchema.default("ANALYST_MAPPED"),
});

const attributionClaimSchema = z.object({
  claim_summary: z.string().trim().min(1).max(10000),
  claimed_actor_text: z.string().trim().min(1).max(500),
  canonical_threat_actor_id: z
    .preprocess((value) => (value ? String(value) : null), z.string().uuid().nullable()),
  mapping_origin: mappingOriginSchema.default("SOURCE_EXPLICIT"),
});

type Context = Awaited<ReturnType<typeof requireOwnedProject>>;
type AnnotationRow = {
  id: string;
  source_id: string;
  selected_text: string | null;
  comment: string | null;
};

const destinationMeta = {
  indicator: {
    outputType: "INDICATOR",
    table: "indicators",
    column: "indicator_id",
  },
  malware: {
    outputType: "MALWARE",
    table: "malware",
    column: "malware_id",
  },
  cve: {
    outputType: "CVE",
    table: "cves",
    column: "cve_id",
  },
  mitre: {
    outputType: "MITRE_TECHNIQUE",
    table: "mitre_techniques",
    column: "mitre_technique_id",
  },
  campaign: {
    outputType: "CAMPAIGN",
    table: "campaigns",
    column: "campaign_id",
  },
  actor: {
    outputType: "THREAT_ACTOR",
    table: "threat_actors",
    column: "threat_actor_id",
  },
  attribution_claim: {
    outputType: "ATTRIBUTION_CLAIM",
    table: "source_attribution_claims",
    column: "attribution_claim_id",
  },
} as const;

async function annotationContext(
  projectId: string,
  sourceId: string,
  annotationId: string,
) {
  const [source, annotation] = [sourceId, annotationId].map((value) =>
    uuid.safeParse(value),
  );
  if (!source.success || !annotation.success) return null;

  const context = await requireOwnedProject(projectId);
  const { data } = await context.supabase
    .from("source_annotations")
    .select("id,source_id,selected_text,comment")
    .eq("project_id", context.projectId)
    .eq("source_id", source.data)
    .eq("id", annotation.data)
    .maybeSingle();
  if (!data) return null;
  return {
    context,
    sourceId: source.data,
    annotation: data as AnnotationRow,
  };
}

function sourceRaw(annotation: AnnotationRow) {
  return String(annotation.selected_text ?? annotation.comment ?? "").trim() || null;
}

function revalidateProcessing(
  projectId: string,
  sourceId: string,
  destination?: ProcessingDestination,
  targetId?: string,
) {
  revalidatePath(`/projects/${projectId}/sources/${sourceId}`);
  revalidatePath(`/projects/${projectId}/sources`);
  revalidatePath(`/projects/${projectId}/processing`);
  revalidatePath(`/projects/${projectId}`);
  if (!destination || !targetId) return;
  const route =
    destination === "indicator"
      ? "indicators"
      : destination === "cve"
        ? "cves"
        : destination === "mitre"
          ? "mitre"
          : destination === "actor"
            ? "actors"
            : destination === "attribution_claim"
              ? null
              : destination;
  if (route) revalidatePath(`/projects/${projectId}/${route}/${targetId}`);
}

async function recordOutput(input: {
  context: Context;
  annotation: AnnotationRow;
  destination: ProcessingDestination;
  targetId: string;
  targetLabel: string;
  action: "CREATED" | "LINKED";
  normalizedValue?: string | null;
  mappingOrigin?: MappingOrigin;
}) {
  const meta = destinationMeta[input.destination];
  const row = {
    project_id: input.context.projectId,
    source_annotation_id: input.annotation.id,
    output_type: meta.outputType,
    output_action: input.action,
    mapping_origin: input.mappingOrigin ?? "SOURCE_EXPLICIT",
    target_label: input.targetLabel.slice(0, 500),
    raw_value: sourceRaw(input.annotation),
    normalized_value: input.normalizedValue?.slice(0, 20000) || null,
    [meta.column]: input.targetId,
    created_by: input.context.user.id,
  };
  const { error } = await input.context.supabase
    .from("source_annotation_outputs")
    .insert(row);
  if (error?.code === "23505") return null;
  return error;
}

async function compensateCreatedTarget(
  context: Context,
  destination: ProcessingDestination,
  targetId: string,
) {
  const meta = destinationMeta[destination];
  if (destination === "attribution_claim") {
    await context.supabase
      .from("source_attribution_claims")
      .delete()
      .eq("project_id", context.projectId)
      .eq("id", targetId);
    return;
  }
  await context.supabase
    .from(meta.table)
    .delete()
    .eq("project_id", context.projectId)
    .eq("id", targetId);
}

async function finishCreatedOutput(input: {
  context: Context;
  annotation: AnnotationRow;
  sourceId: string;
  destination: ProcessingDestination;
  targetId: string;
  targetLabel: string;
  normalizedValue?: string | null;
  mappingOrigin?: MappingOrigin;
}): Promise<ProcessingActionState> {
  const ledgerError = await recordOutput({
    context: input.context,
    annotation: input.annotation,
    destination: input.destination,
    targetId: input.targetId,
    targetLabel: input.targetLabel,
    action: "CREATED",
    normalizedValue: input.normalizedValue,
    mappingOrigin: input.mappingOrigin,
  });
  if (ledgerError) {
    await compensateCreatedTarget(input.context, input.destination, input.targetId);
    return {
      error:
        "The structured record was not retained because its annotation provenance could not be recorded.",
    };
  }
  revalidateProcessing(
    input.context.projectId,
    input.sourceId,
    input.destination,
    input.targetId,
  );
  return {
    success: "Structured record created with annotation provenance.",
    targetId: input.targetId,
    targetType: input.destination,
  };
}

export async function setAnnotationProcessingState(
  projectId: string,
  sourceId: string,
  annotationId: string,
  nextState: AnnotationProcessingState,
  note = "",
): Promise<ProcessingActionState> {
  const state = stateSchema.safeParse(nextState);
  if (!state.success) return { error: "Invalid processing state." };
  if (state.data === "IGNORED" && !note.trim()) {
    return { error: "Record why the annotation is being ignored." };
  }
  if (note.length > 4000) return { error: "Processing note is too long." };

  const resolved = await annotationContext(projectId, sourceId, annotationId);
  if (!resolved) return { error: "Source annotation not found." };

  const { error } = await resolved.context.supabase
    .from("source_annotations")
    .update({
      processing_state: state.data,
      processing_note: note.trim() || null,
      processed_at: state.data === "UNPROCESSED" ? null : new Date().toISOString(),
      processed_by:
        state.data === "UNPROCESSED" ? null : resolved.context.user.id,
    })
    .eq("project_id", resolved.context.projectId)
    .eq("source_id", resolved.sourceId)
    .eq("id", resolved.annotation.id);
  if (error) return { error: "Unable to update annotation processing state." };

  revalidateProcessing(resolved.context.projectId, resolved.sourceId);
  return {
    success:
      state.data === "UNPROCESSED"
        ? "Annotation reopened for processing."
        : state.data === "IGNORED"
          ? "Annotation marked ignored."
          : "Annotation marked processed.",
  };
}

function revalidateSourceClaim(
  projectId: string,
  sourceId?: string,
  sourceClaimId?: string,
) {
  revalidatePath(`/projects/${projectId}/source-claims`);
  if (sourceClaimId) {
    revalidatePath(`/projects/${projectId}/source-claims/${sourceClaimId}`);
  }
  if (sourceId) {
    revalidatePath(`/projects/${projectId}/sources/${sourceId}`);
    revalidatePath(`/projects/${projectId}/sources`);
  }
}

function normalizeSourceQualifier(value: unknown) {
  return String(value ?? "").trim().slice(0, 1000);
}

export async function createSourceClaimFromAnnotation(
  projectId: string,
  sourceId: string,
  annotationId: string,
  formData: FormData,
): Promise<ProcessingActionState> {
  const resolved = await annotationContext(projectId, sourceId, annotationId);
  if (!resolved) return { error: "Source annotation not found." };

  const parsed = sourceClaimCreateSchema.safeParse({
    claim_summary: formData.get("claim_summary"),
    claim_kind: formData.get("claim_kind") ?? "OTHER",
    stance: formData.get("stance") ?? "ASSERTS",
    source_qualifier: formData.get("source_qualifier") ?? "",
    mapping_origin: formData.get("mapping_origin") ?? "ANALYST_MAPPED",
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid Source Claim.",
    };
  }

  const { data, error } = await resolved.context.supabase.rpc(
    "create_source_claim_from_annotation",
    {
      p_project_id: resolved.context.projectId,
      p_source_annotation_id: resolved.annotation.id,
      p_claim_summary: parsed.data.claim_summary,
      p_claim_kind: parsed.data.claim_kind,
      p_stance: parsed.data.stance,
      p_source_qualifier: parsed.data.source_qualifier || null,
      p_mapping_origin: parsed.data.mapping_origin,
    },
  );
  if (error) {
    return {
      error:
        error.message.includes("SOURCE_ANNOTATION_NOT_FOUND")
          ? "Source annotation not found."
          : "Unable to create Source Claim with annotation provenance.",
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  const claimId = String(row?.source_claim_id ?? "");
  if (!uuid.safeParse(claimId).success) {
    return { error: "Source Claim was not returned by the database." };
  }

  revalidateSourceClaim(resolved.context.projectId, resolved.sourceId, claimId);
  return {
    success:
      "Source Claim created. The source position is preserved separately from later analytical judgement.",
    targetId: claimId,
    targetType: "source_claim",
  };
}

export async function linkSourceClaimFromAnnotation(
  projectId: string,
  sourceId: string,
  annotationId: string,
  sourceClaimId: string,
  stanceValue: SourceClaimStance,
  sourceQualifier = "",
  mappingOriginValue: MappingOrigin = "ANALYST_MAPPED",
): Promise<ProcessingActionState> {
  const claimId = uuid.safeParse(sourceClaimId);
  const stance = sourceClaimStanceSchema.safeParse(stanceValue);
  const origin = mappingOriginSchema.safeParse(mappingOriginValue);
  const qualifier = normalizeSourceQualifier(sourceQualifier);
  if (!claimId.success || !stance.success || !origin.success) {
    return { error: "Invalid Source Claim link." };
  }

  const resolved = await annotationContext(projectId, sourceId, annotationId);
  if (!resolved) return { error: "Source annotation not found." };

  const { data: claim } = await resolved.context.supabase
    .from("source_claims")
    .select("id")
    .eq("project_id", resolved.context.projectId)
    .eq("id", claimId.data)
    .maybeSingle();
  if (!claim) {
    return { error: "Selected Source Claim is not in this Investigation." };
  }

  const { error } = await resolved.context.supabase.rpc(
    "link_source_claim_from_annotation",
    {
      p_project_id: resolved.context.projectId,
      p_source_annotation_id: resolved.annotation.id,
      p_source_claim_id: claimId.data,
      p_stance: stance.data,
      p_source_qualifier: qualifier || null,
      p_mapping_origin: origin.data,
    },
  );
  if (error) {
    return { error: "Unable to link the annotation to this Source Claim." };
  }

  revalidateSourceClaim(
    resolved.context.projectId,
    resolved.sourceId,
    claimId.data,
  );
  return {
    success:
      "Existing Source Claim linked. Stance records the source position, not CITEM agreement.",
    targetId: claimId.data,
    targetType: "source_claim",
    linkedExisting: true,
  };
}

export async function updateSourceClaimAssertion(
  projectId: string,
  assertionId: string,
  stanceValue: SourceClaimStance,
  sourceQualifier = "",
  mappingOriginValue: MappingOrigin = "ANALYST_MAPPED",
): Promise<ProcessingActionState> {
  const assertion = uuid.safeParse(assertionId);
  const stance = sourceClaimStanceSchema.safeParse(stanceValue);
  const origin = mappingOriginSchema.safeParse(mappingOriginValue);
  if (!assertion.success || !stance.success || !origin.success) {
    return { error: "Invalid Source Claim assertion update." };
  }
  const context = await requireOwnedProject(projectId);
  const { data: row } = await context.supabase
    .from("source_claim_assertions")
    .select("id,source_claim_id,source_annotation_id")
    .eq("project_id", context.projectId)
    .eq("id", assertion.data)
    .maybeSingle();
  if (!row) return { error: "Source Claim assertion not found." };

  const { data, error } = await context.supabase.rpc(
    "update_source_claim_assertion",
    {
      p_project_id: context.projectId,
      p_assertion_id: assertion.data,
      p_stance: stance.data,
      p_source_qualifier: normalizeSourceQualifier(sourceQualifier) || null,
      p_mapping_origin: origin.data,
    },
  );
  if (error || data !== true) {
    return { error: "Unable to update Source Claim assertion." };
  }

  revalidateSourceClaim(context.projectId, undefined, String(row.source_claim_id));
  return { success: "Source position updated." };
}

export async function unlinkSourceClaimAssertion(
  projectId: string,
  sourceId: string,
  annotationId: string,
  assertionId: string,
): Promise<ProcessingActionState> {
  const assertion = uuid.safeParse(assertionId);
  if (!assertion.success) return { error: "Source Claim assertion not found." };

  const resolved = await annotationContext(projectId, sourceId, annotationId);
  if (!resolved) return { error: "Source annotation not found." };

  const { data, error } = await resolved.context.supabase.rpc(
    "unlink_source_claim_assertion",
    {
      p_project_id: resolved.context.projectId,
      p_source_annotation_id: resolved.annotation.id,
      p_assertion_id: assertion.data,
    },
  );
  if (error) {
    return { error: "Unable to unlink Source Claim provenance." };
  }

  const row = Array.isArray(data) ? data[0] : data;
  const claimId = String(row?.source_claim_id ?? "");
  revalidateSourceClaim(
    resolved.context.projectId,
    resolved.sourceId,
    uuid.safeParse(claimId).success ? claimId : undefined,
  );
  return {
    success: row?.deleted_claim
      ? "Source Claim provenance removed. The unsupported claim was also removed."
      : "Source Claim provenance unlinked. Other source positions were preserved.",
  };
}

export async function updateSourceClaim(
  projectId: string,
  sourceClaimId: string,
  input: { claim_summary: string; claim_kind: SourceClaimKind },
): Promise<ProcessingActionState> {
  const claimId = uuid.safeParse(sourceClaimId);
  const summary = z.string().trim().min(1).max(10000).safeParse(input.claim_summary);
  const kind = sourceClaimKindSchema.safeParse(input.claim_kind);
  if (!claimId.success || !summary.success || !kind.success) {
    return { error: "Invalid Source Claim." };
  }
  const context = await requireOwnedProject(projectId);
  const { data, error } = await context.supabase
    .from("source_claims")
    .update({ claim_summary: summary.data, claim_kind: kind.data })
    .eq("project_id", context.projectId)
    .eq("id", claimId.data)
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "Unable to update Source Claim." };

  revalidateSourceClaim(context.projectId, undefined, claimId.data);
  return { success: "Source Claim updated." };
}

export async function deleteSourceClaim(
  projectId: string,
  sourceClaimId: string,
): Promise<ProcessingActionState> {
  const claimId = uuid.safeParse(sourceClaimId);
  if (!claimId.success) return { error: "Source Claim not found." };
  const context = await requireOwnedProject(projectId);

  const { data: assertions } = await context.supabase
    .from("source_claim_assertions")
    .select("source_annotation_id")
    .eq("project_id", context.projectId)
    .eq("source_claim_id", claimId.data);

  const { data, error } = await context.supabase
    .from("source_claims")
    .delete()
    .eq("project_id", context.projectId)
    .eq("id", claimId.data)
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "Unable to delete Source Claim." };

  revalidatePath(`/projects/${context.projectId}/source-claims`);
  for (const assertion of assertions ?? []) {
    const annotationId = String(assertion.source_annotation_id ?? "");
    if (!annotationId) continue;
    const { data: annotation } = await context.supabase
      .from("source_annotations")
      .select("source_id")
      .eq("project_id", context.projectId)
      .eq("id", annotationId)
      .maybeSingle();
    if (annotation?.source_id) {
      revalidatePath(
        `/projects/${context.projectId}/sources/${annotation.source_id}`,
      );
    }
  }
  return { success: "Source Claim and its source-position links deleted." };
}

export async function processAnnotationIndicatorBatch(
  projectId: string,
  sourceId: string,
  annotationId: string,
  candidateInput: Array<{ observedValue: string; type: string }>,
): Promise<ProcessingActionState> {
  const candidates = batchIndicatorCandidateSchema.safeParse(candidateInput);
  if (!candidates.success) return { error: "Invalid Indicator candidate batch." };
  const resolved = await annotationContext(projectId, sourceId, annotationId);
  if (!resolved) return { error: "Source annotation not found." };
  const { context, annotation } = resolved;

  let created = 0;
  let linked = 0;
  let failed = 0;

  for (const candidate of candidates.data) {
    const parsed = indicatorSchema.safeParse({
      value: candidate.observedValue,
      type: candidate.type,
      confidence: "MEDIUM",
      status: "UNVERIFIED",
      source: null,
      tags: "",
      first_seen: "",
      last_seen: "",
      analyst_rationale: "",
      current_relevance: "",
    });
    if (!parsed.success) {
      failed += 1;
      continue;
    }

    const normalized = normalizeIndicatorValue(parsed.data.value, parsed.data.type);
    let { data: target } = await context.supabase
      .from("indicators")
      .select("id,value,type")
      .eq("project_id", context.projectId)
      .eq("type", parsed.data.type)
      .eq("normalized_value", normalized)
      .maybeSingle();
    let action: "CREATED" | "LINKED" = "LINKED";

    if (!target) {
      const inserted = await context.supabase
        .from("indicators")
        .insert({ ...parsed.data, project_id: context.projectId })
        .select("id,value,type")
        .single();
      if (inserted.data) {
        target = inserted.data;
        action = "CREATED";
      } else if (inserted.error?.code === "23505") {
        const raced = await context.supabase
          .from("indicators")
          .select("id,value,type")
          .eq("project_id", context.projectId)
          .eq("type", parsed.data.type)
          .eq("normalized_value", normalized)
          .maybeSingle();
        target = raced.data;
      }
    }

    if (!target) {
      failed += 1;
      continue;
    }

    const ledgerError = await recordOutput({
      context,
      annotation,
      destination: "indicator",
      targetId: target.id,
      targetLabel: `${target.type} · ${target.value}`,
      action,
      normalizedValue: normalized,
    });
    if (ledgerError) {
      if (action === "CREATED") {
        await compensateCreatedTarget(context, "indicator", target.id);
      }
      failed += 1;
      continue;
    }
    if (action === "CREATED") created += 1;
    else linked += 1;
  }

  revalidateProcessing(context.projectId, sourceId);
  if (!created && !linked) {
    return { error: `No Indicator candidates were accepted. ${failed} failed validation or persistence.` };
  }
  return {
    success:
      `Processed ${created + linked} Indicator candidate(s): ${created} created, ${linked} linked to existing.` +
      (failed ? ` ${failed} skipped.` : ""),
  };
}

export async function createAnnotationOutput(
  projectId: string,
  sourceId: string,
  annotationId: string,
  destinationValue: ProcessingDestination,
  formData: FormData,
): Promise<ProcessingActionState> {
  const destination = destinationSchema.safeParse(destinationValue);
  if (!destination.success) return { error: "Unsupported processing destination." };
  const resolved = await annotationContext(projectId, sourceId, annotationId);
  if (!resolved) return { error: "Source annotation not found." };
  const { context, annotation } = resolved;

  if (destination.data === "indicator") {
    const parsed = indicatorSchema.safeParse({
      value: formData.get("value"),
      type: formData.get("type"),
      confidence: "MEDIUM",
      status: "UNVERIFIED",
      source: null,
      tags: "",
      first_seen: formData.get("first_seen") ?? "",
      last_seen: formData.get("last_seen") ?? "",
      analyst_rationale: "",
      current_relevance: "",
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid Indicator." };

    const normalized = normalizeIndicatorValue(parsed.data.value, parsed.data.type);
    const { data: existing } = await context.supabase
      .from("indicators")
      .select("id,value,type")
      .eq("project_id", context.projectId)
      .eq("type", parsed.data.type)
      .eq("normalized_value", normalized)
      .maybeSingle();
    if (existing) {
      const ledgerError = await recordOutput({
        context,
        annotation,
        destination: "indicator",
        targetId: existing.id,
        targetLabel: `${existing.type} · ${existing.value}`,
        action: "LINKED",
        normalizedValue: normalized,
      });
      if (ledgerError) return { error: "Unable to record Indicator provenance." };
      revalidateProcessing(context.projectId, sourceId, "indicator", existing.id);
      return {
        success: "Exact existing Indicator linked to this annotation.",
        targetId: existing.id,
        targetType: "indicator",
        linkedExisting: true,
      };
    }

    const { data, error } = await context.supabase
      .from("indicators")
      .insert({ ...parsed.data, project_id: context.projectId })
      .select("id,value,type")
      .single();
    if (error || !data) return { error: "Unable to create Indicator." };
    return finishCreatedOutput({
      context,
      annotation,
      sourceId,
      destination: "indicator",
      targetId: data.id,
      targetLabel: `${data.type} · ${data.value}`,
      normalizedValue: normalized,
    });
  }

  if (destination.data === "malware") {
    const hashes = Object.fromEntries(
      ["md5", "sha1", "sha256"]
        .map((key) => [key, String(formData.get(key) ?? "").trim()])
        .filter(([, value]) => value),
    );
    const parsed = malwareSchema.safeParse({
      name: formData.get("name"),
      family: formData.get("family"),
      hashes: JSON.stringify(hashes),
      description: formData.get("description") ?? "",
      behavior: formData.get("behavior") ?? "",
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid Malware." };
    const { data, error } = await context.supabase
      .from("malware")
      .insert({ ...parsed.data, project_id: context.projectId })
      .select("id,name")
      .single();
    if (error?.code === "23505") {
      return { error: "A Malware record with this name already exists. Link the existing record instead." };
    }
    if (error || !data) return { error: "Unable to create Malware." };
    return finishCreatedOutput({
      context,
      annotation,
      sourceId,
      destination: "malware",
      targetId: data.id,
      targetLabel: data.name,
      normalizedValue: data.name,
    });
  }

  if (destination.data === "cve") {
    const parsed = cveSchema.safeParse({
      cve_id: formData.get("cve_id"),
      severity: formData.get("severity"),
      description: formData.get("description") ?? "",
      affected_product: formData.get("affected_product") ?? "",
      exploit_status: formData.get("exploit_status") ?? "NONE",
      references: "",
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid CVE." };
    const { data: existing } = await context.supabase
      .from("cves")
      .select("id,cve_id")
      .eq("project_id", context.projectId)
      .eq("cve_id", parsed.data.cve_id)
      .maybeSingle();
    if (existing) {
      const ledgerError = await recordOutput({
        context,
        annotation,
        destination: "cve",
        targetId: existing.id,
        targetLabel: existing.cve_id,
        action: "LINKED",
        normalizedValue: existing.cve_id,
      });
      if (ledgerError) return { error: "Unable to record CVE provenance." };
      revalidateProcessing(context.projectId, sourceId, "cve", existing.id);
      return {
        success: "Existing CVE linked to this annotation.",
        targetId: existing.id,
        targetType: "cve",
        linkedExisting: true,
      };
    }
    const { data, error } = await context.supabase
      .from("cves")
      .insert({ ...parsed.data, project_id: context.projectId })
      .select("id,cve_id")
      .single();
    if (error || !data) return { error: "Unable to create CVE." };
    return finishCreatedOutput({
      context,
      annotation,
      sourceId,
      destination: "cve",
      targetId: data.id,
      targetLabel: data.cve_id,
      normalizedValue: data.cve_id,
    });
  }

  if (destination.data === "mitre") {
    const parsed = mappingInput.safeParse({
      technique_id: formData.get("technique_id"),
      mapping_origin: formData.get("mapping_origin"),
      mapping_context: formData.get("mapping_context"),
      mapping_rationale: formData.get("mapping_rationale"),
      expected_source_wording: formData.get("expected_source_wording"),
    });
    if (!parsed.success) return { error: "Select a catalog technique and record context and rationale." };
    if ((sourceRaw(annotation) ?? "") !== parsed.data.expected_source_wording) return { error: "Source wording changed. Reopen the annotation before mapping." };
    const installed = await getEnterpriseCatalog();
    if (installed.status !== "AVAILABLE" || !installed.catalog) return { error: "ATT&CK catalog unavailable. No mapping saved." };
    const selected = lookupTechnique(installed.catalog, parsed.data.technique_id);
    if (!selected.technique) return { error: "Unknown or invalid ATT&CK technique ID." };
    const { data, error } = await context.supabase.rpc("map_annotation_attack_v1", {
      p_project_id: context.projectId,
      p_source_id: resolved.sourceId,
      p_annotation_id: annotation.id,
      p_attack_id: selected.technique.attackId,
      p_release_version: installed.catalog.release.version,
      p_origin: parsed.data.mapping_origin,
      p_context: parsed.data.mapping_context,
      p_rationale: parsed.data.mapping_rationale,
      p_expected_wording: parsed.data.expected_source_wording,
    });
    if (error || !data?.target_id || !data?.output_id) {
      return { error: "ATT&CK mapping not saved. Check migration 094, source eligibility, or changed mapping context." };
    }
    revalidateProcessing(context.projectId, resolved.sourceId, "mitre", data.target_id);
    return { success: data.replayed ? "Existing mapping retained; original provenance unchanged." : "ATT&CK mapping saved with original provenance.", targetId: data.target_id, targetType: "mitre", linkedExisting: !data.created };
  }

  if (destination.data === "campaign") {
    const parsed = campaignSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      start_date: "",
      end_date: "",
      targets: "",
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid Campaign." };
    const { data, error } = await context.supabase
      .from("campaigns")
      .insert({ ...parsed.data, project_id: context.projectId })
      .select("id,name")
      .single();
    if (error?.code === "23505") return { error: "A Campaign with this name already exists. Link it instead." };
    if (error || !data) return { error: "Unable to create Campaign." };
    return finishCreatedOutput({
      context,
      annotation,
      sourceId,
      destination: "campaign",
      targetId: data.id,
      targetLabel: data.name,
      normalizedValue: data.name,
      mappingOrigin: "SOURCE_EXPLICIT",
    });
  }

  if (destination.data === "actor") {
    const origin = mappingOriginSchema.safeParse(
      formData.get("mapping_origin") ?? "ANALYST_MAPPED",
    );
    const parsed = actorSchema.safeParse({
      name: formData.get("name"),
      aliases: formData.get("aliases") ?? "",
      country: formData.get("country") ?? "",
      motivations: "",
      description: formData.get("description") ?? "",
      known_ttps: "",
      references: "",
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid Threat Actor." };
    if (!origin.success) return { error: "Invalid mapping origin." };
    const { data, error } = await context.supabase
      .from("threat_actors")
      .insert({ ...parsed.data, project_id: context.projectId })
      .select("id,name")
      .single();
    if (error?.code === "23505") return { error: "A Threat Actor with this canonical name already exists. Link it instead." };
    if (error || !data) return { error: "Unable to create Threat Actor." };
    return finishCreatedOutput({
      context,
      annotation,
      sourceId,
      destination: "actor",
      targetId: data.id,
      targetLabel: data.name,
      normalizedValue: data.name,
      mappingOrigin: origin.data,
    });
  }

  const claim = attributionClaimSchema.safeParse({
    claim_summary: formData.get("claim_summary"),
    claimed_actor_text: formData.get("claimed_actor_text"),
    canonical_threat_actor_id: formData.get("canonical_threat_actor_id"),
    mapping_origin: formData.get("mapping_origin") ?? "SOURCE_EXPLICIT",
  });
  if (!claim.success) {
    return { error: claim.error.issues[0]?.message ?? "Invalid attribution claim." };
  }
  if (claim.data.canonical_threat_actor_id) {
    const { data: actor } = await context.supabase
      .from("threat_actors")
      .select("id")
      .eq("project_id", context.projectId)
      .eq("id", claim.data.canonical_threat_actor_id)
      .maybeSingle();
    if (!actor) return { error: "Selected canonical Threat Actor is not in this Investigation." };
  }

  const { data, error } = await context.supabase
    .from("source_attribution_claims")
    .insert({
      ...claim.data,
      project_id: context.projectId,
      source_annotation_id: annotation.id,
      created_by: context.user.id,
    })
    .select("id,claimed_actor_text")
    .single();
  if (error || !data) return { error: "Unable to record source attribution claim." };
  const result = await finishCreatedOutput({
    context,
    annotation,
    sourceId,
    destination: "attribution_claim",
    targetId: data.id,
    targetLabel: `Source attribution claim · ${data.claimed_actor_text}`,
    normalizedValue: claim.data.canonical_threat_actor_id ?? claim.data.claimed_actor_text,
    mappingOrigin: claim.data.mapping_origin,
  });
  if (result.success && claim.data.canonical_threat_actor_id) {
    revalidatePath(
      `/projects/${context.projectId}/actors/${claim.data.canonical_threat_actor_id}`,
    );
  }
  return result;
}

async function targetLabel(
  context: Context,
  destination: ProcessingDestination,
  targetId: string,
): Promise<{ label: string; normalized: string } | null> {
  if (destination === "indicator") {
    const { data } = await context.supabase
      .from("indicators")
      .select("id,value,type,normalized_value")
      .eq("project_id", context.projectId)
      .eq("id", targetId)
      .maybeSingle();
    return data
      ? { label: `${data.type} · ${data.value}`, normalized: data.normalized_value }
      : null;
  }
  if (destination === "malware") {
    const { data } = await context.supabase
      .from("malware")
      .select("id,name")
      .eq("project_id", context.projectId)
      .eq("id", targetId)
      .maybeSingle();
    return data ? { label: data.name, normalized: data.name } : null;
  }
  if (destination === "cve") {
    const { data } = await context.supabase
      .from("cves")
      .select("id,cve_id")
      .eq("project_id", context.projectId)
      .eq("id", targetId)
      .maybeSingle();
    return data ? { label: data.cve_id, normalized: data.cve_id } : null;
  }
  if (destination === "mitre") {
    const { data } = await context.supabase
      .from("mitre_techniques")
      .select("id,technique_id,technique_name")
      .eq("project_id", context.projectId)
      .eq("id", targetId)
      .maybeSingle();
    return data
      ? {
          label: `${data.technique_id} · ${data.technique_name}`,
          normalized: data.technique_id,
        }
      : null;
  }
  if (destination === "campaign") {
    const { data } = await context.supabase
      .from("campaigns")
      .select("id,name")
      .eq("project_id", context.projectId)
      .eq("id", targetId)
      .maybeSingle();
    return data ? { label: data.name, normalized: data.name } : null;
  }
  if (destination === "actor") {
    const { data } = await context.supabase
      .from("threat_actors")
      .select("id,name")
      .eq("project_id", context.projectId)
      .eq("id", targetId)
      .maybeSingle();
    return data ? { label: data.name, normalized: data.name } : null;
  }
  return null;
}

export async function linkAnnotationOutput(
  projectId: string,
  sourceId: string,
  annotationId: string,
  destinationValue: ProcessingDestination,
  targetId: string,
  mappingOriginValue: MappingOrigin = "SOURCE_EXPLICIT",
): Promise<ProcessingActionState> {
  const destination = destinationSchema.safeParse(destinationValue);
  const target = uuid.safeParse(targetId);
  const origin = mappingOriginSchema.safeParse(mappingOriginValue);
  if (!destination.success || destination.data === "attribution_claim" || !target.success) {
    return { error: "Invalid existing-record selection." };
  }
  if (!origin.success) return { error: "Invalid mapping origin." };
  if (destination.data === "mitre") return { error: "Use the catalog-backed ATT&CK create-or-link workflow." };

  const resolved = await annotationContext(projectId, sourceId, annotationId);
  if (!resolved) return { error: "Source annotation not found." };
  const label = await targetLabel(resolved.context, destination.data, target.data);
  if (!label) return { error: "The selected record is not available in this Investigation." };

  const error = await recordOutput({
    context: resolved.context,
    annotation: resolved.annotation,
    destination: destination.data,
    targetId: target.data,
    targetLabel: label.label,
    action: "LINKED",
    normalizedValue: label.normalized,
    mappingOrigin: origin.data,
  });
  if (error) return { error: "Unable to record annotation provenance." };

  revalidateProcessing(
    resolved.context.projectId,
    resolved.sourceId,
    destination.data,
    target.data,
  );
  return {
    success: "Existing record linked to the source annotation.",
    targetId: target.data,
    targetType: destination.data,
  };
}

export async function unlinkAnnotationOutput(
  projectId: string,
  sourceId: string,
  annotationId: string,
  outputId: string,
): Promise<ProcessingActionState> {
  const output = uuid.safeParse(outputId);
  if (!output.success) return { error: "Processing output not found." };
  const resolved = await annotationContext(projectId, sourceId, annotationId);
  if (!resolved) return { error: "Source annotation not found." };

  const { data: existing, error: lookupError } = await resolved.context.supabase
    .from("source_annotation_outputs")
    .select("id,output_type,attribution_claim_id")
    .eq("project_id", resolved.context.projectId)
    .eq("source_annotation_id", resolved.annotation.id)
    .eq("id", output.data)
    .maybeSingle();
  if (lookupError || !existing) return { error: "Processing output not found." };

  if (existing.output_type === "ATTRIBUTION_CLAIM" && existing.attribution_claim_id) {
    const { data: claim, error: claimError } = await resolved.context.supabase
      .from("source_attribution_claims")
      .delete()
      .eq("project_id", resolved.context.projectId)
      .eq("source_annotation_id", resolved.annotation.id)
      .eq("id", existing.attribution_claim_id)
      .select("id,canonical_threat_actor_id")
      .maybeSingle();
    if (claimError || !claim) {
      return {
        error:
          "Unable to delete the source attribution claim. Apply Stage 3 hardening migration 059 and retry.",
      };
    }
    revalidateProcessing(resolved.context.projectId, resolved.sourceId);
    if (claim.canonical_threat_actor_id) {
      revalidatePath(
        `/projects/${resolved.context.projectId}/actors/${claim.canonical_threat_actor_id}`,
      );
    }
    return { success: "Source attribution claim deleted with its provenance link." };
  }

  const { data, error } = await resolved.context.supabase
    .from("source_annotation_outputs")
    .delete()
    .eq("project_id", resolved.context.projectId)
    .eq("source_annotation_id", resolved.annotation.id)
    .eq("id", output.data)
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "Unable to unlink processing output." };

  revalidateProcessing(resolved.context.projectId, resolved.sourceId);
  return { success: "Annotation output unlinked. The structured record was preserved." };
}
