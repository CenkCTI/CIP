import { z } from "zod";
import { text, referenceIds } from "./validation";
import { brainstormSchemas } from "./brainstorm";
import { qicSchemas } from "./qic";
import { achSchemas } from "./ach";
import { signpostSchemas } from "./signposts";

export const methods = {
  SB: { title: "Structured Brainstorming", purpose: "Generate and organize competing explanations, unknowns and collection ideas.", output: "A reviewed set of alternatives and follow-up ideas." },
  KAC: { title: "Key Assumptions Check", purpose: "Examine the assumptions on which a line of reasoning depends.", output: "Documented tests, impacts and validation plans." },
  QIC: { title: "Quality of Information Check", purpose: "Assess available material against a defined analytical question.", output: "A scoped account of information quality and collection limitations." },
  ACH: { title: "Analysis of Competing Hypotheses", purpose: "Compare evidence against falsifiable alternatives.", output: "An explicit comparison with limitations and remaining alternatives." },
  ISC: { title: "Indicators & Signposts of Change", purpose: "Define developments to watch and interpret recorded observations.", output: "An observation history with documented coverage." },
} as const;
export const methodCodes = ["SB", "KAC", "QIC", "ACH", "ISC"] as const;
export const statuses = ["DRAFT", "IN_PROGRESS", "COMPLETED", "ARCHIVED"] as const;
export const materialTypes = [
  "SOURCE", "ANNOTATION", "SOURCE_CLAIM", "SOURCE_CLAIM_ASSERTION", "EVIDENCE", "TIMELINE_EVENT", "INDICATOR",
  "ACTOR", "CAMPAIGN", "MALWARE", "CVE", "MITRE", "INFRASTRUCTURE_CLUSTER", "RESEARCH_NOTE", "INFORMATION_GAP", "COLLECTION_REQUIREMENT",
  "BEHAVIOR_ASSESSMENT",
] as const;
export const materialRoles = ["CONTEXT", "SUPPORTING", "CONTRADICTING", "LIMITATION", "COLLECTION_TARGET"] as const;
export const findingTypes = ["OBSERVATION", "ASSUMPTION_LIMITATION", "INFORMATION_LIMITATION", "HYPOTHESIS_COMPARISON", "CONTRADICTION", "CHANGE_OBSERVATION", "COLLECTION_NEED"] as const;
export const relationTypes = ["RELATED", "INFORMS", "CHALLENGES", "FOLLOWS_UP"] as const;

export const metadataSchema = z.strictObject({
  method: z.enum(methodCodes), title: text(3, 160), question: text(5, 2000), questionId: z.uuid().nullable(),
  objective: text(0, 2000), scope: text(0, 3000), status: z.enum(statuses),
  limitations: text(0, 3000), reviewOn: z.iso.date().nullable(),
});

export const entrySchemas = {
  ...brainstormSchemas,
  ...qicSchemas,
  ...achSchemas,
  ...signpostSchemas,
  MATERIAL: z.strictObject({ type: z.enum(materialTypes), recordId: z.uuid(), role: z.enum(materialRoles), reason: text(0, 2000) }),
  FINDING: z.strictObject({ type: z.enum(findingTypes), title: text(3, 160), statement: text(10, 3000), rationale: text(10, 2000), limitations: text(0, 2000),
    supporting: referenceIds, contradicting: referenceIds, objects: referenceIds }),
  FEEDBACK: z.strictObject({ type: z.enum(["INFORMATION_GAP", "COLLECTION_REQUIREMENT"]), recordId: z.uuid().nullable(), description: text(0, 4000),
    reason: text(10, 2000), originId: z.uuid().nullable(), gapId: z.uuid().nullable() }),
  RELATION: z.strictObject({ sessionId: z.uuid(), type: z.enum(relationTypes), reason: text(10, 2000) }),
};

const kind = z.enum(Object.keys(entrySchemas) as [keyof typeof entrySchemas, ...(keyof typeof entrySchemas)[]]);
export const saveSchema = z.strictObject({
  sessionId: z.uuid().nullable(),
  expected: z.number().int().positive().nullable(),
  requestId: z.uuid(),
  change: z.discriminatedUnion("op", [
    z.strictObject({ op: z.literal("CREATE"), data: metadataSchema }),
    z.strictObject({ op: z.literal("METADATA"), data: metadataSchema }),
    z.strictObject({ op: z.literal("ENTRY"), entryId: z.uuid().optional(), kind, data: z.record(z.string(), z.unknown()) }),
    z.strictObject({ op: z.literal("ARCHIVE"), entryId: z.uuid(), kind }),
  ]),
}).superRefine(({ sessionId, expected, change }, ctx) => {
  if (change.op === "CREATE" ? sessionId !== null || expected !== null : !sessionId || !expected) {
    ctx.addIssue({ code: "custom", path: ["sessionId"], message: "Invalid session or revision." });
  }
  if (change.op === "ENTRY" && !entrySchemas[change.kind].safeParse(change.data).success)
    ctx.addIssue({ code: "custom", path: ["change", "data"], message: "Check the required analytical fields and limits." });
});

export type AnalysisSession = {
  id: string; project_id: string; method: keyof typeof methods; title: string; question: string;
  question_id: string | null; objective: string; scope: string; limitations: string; status: typeof statuses[number];
  review_on: string | null; revision: number; updated_at: string; review_required?: boolean;
};
export type AnalysisEntry = {
  id: string; session_id: string; kind: string; archived: boolean; revision: number; data: Record<string, unknown>; updated_at: string;
};
type Quality = { id: string; title?: string; reviewId: string | null; grade: number | string | null; stale: boolean; status?: string; claimId?: string };
export type Material = {
  type: typeof materialTypes[number]; id: string; label: string; version: string | null; status: string | null; availability: string;
  source: Quality | null; annotation: Quality | null; assertion: Quality | null; lineage: [string, string][] | null;
  attack?: { techniqueId?:string;attackId?:string;mappingCount?:number;mappings?:{annotationId:string;context:string;origin:string;catalogRelease:string}[];
    mappingsTruncated?:boolean;assessmentId?:string;assessmentReviewId?:string;assessmentRevision?:number;scope?:string;context?:string;
    rationale?:string;reviewRequired?:boolean;supporting?:string[];contradicting?:string[];limitations?:string;coverage?:string;catalogRelease?:string };
};

export function materialLink(projectId: string, value: Material) {
  const root = `/projects/${projectId}`;
  if (value.type === "SOURCE_CLAIM_ASSERTION" && value.assertion?.claimId) return `${root}/source-claims/${value.assertion.claimId}`;
  if (value.type === "ANNOTATION" && value.source?.id) return `${root}/sources/${value.source.id}?annotation=${value.id}`;
  const paths: Partial<Record<Material["type"], string>> = {
    SOURCE: "/sources/", SOURCE_CLAIM: "/source-claims/", EVIDENCE: "?tab=evidence#evidence-",
    TIMELINE_EVENT: "/timeline/", INDICATOR: "/indicators/", ACTOR: "/actors/", CAMPAIGN: "/campaigns/",
    MALWARE: "/malware/", CVE: "/cves/", MITRE: "/mitre/", INFRASTRUCTURE_CLUSTER: "/infrastructure/",
    RESEARCH_NOTE: "/notes?note=", INFORMATION_GAP: "/collection?gap=", COLLECTION_REQUIREMENT: "/collection?requirement=",
  };
  if (value.type === "BEHAVIOR_ASSESSMENT" && value.attack?.techniqueId)
    return `${root}?tab=mitre#${value.attack.techniqueId}`;
  if (value.type === "INFORMATION_GAP" || value.type === "COLLECTION_REQUIREMENT")
    return root + paths[value.type] + value.id + `#${value.id}`;
  return paths[value.type] ? root + paths[value.type] + value.id : `${root}/fusion?view=inventory`;
}

export const label = (value: string) => value.replaceAll("_", " ");
