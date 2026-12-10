// Central method catalog. Only implemented capabilities are exposed.
const legacy = {
  SB: { title: "Structured Brainstorming", purpose: "Generate and organize competing explanations, unknowns and collection ideas.", output: "A reviewed set of alternatives and follow-up ideas." },
  KAC: { title: "Key Assumptions Check", purpose: "Examine the assumptions on which a line of reasoning depends.", output: "Documented tests, impacts and validation plans." },
  QIC: { title: "Quality of Information Check", purpose: "Assess available material against a defined analytical question.", output: "A scoped account of information quality and collection limitations." },
  ACH: { title: "Analysis of Competing Hypotheses", purpose: "Compare evidence against falsifiable alternatives.", output: "An explicit comparison with limitations and remaining alternatives." },
  ISC: { title: "Indicators & Signposts of Change", purpose: "Define developments to watch and interpret recorded observations.", output: "An observation history with documented coverage." },
} as const;
export const structuredMethodCodes = ["SB","KAC","QIC","ACH","ISC"] as const;
export const intrusionMethodCodes = ["DM","CKC","POP"] as const;
export const methodCodes = [...structuredMethodCodes,...intrusionMethodCodes] as const;
export type AnalyticalMethod = typeof methodCodes[number];
export type AnalyticalCategory = "STRUCTURED_ANALYSIS" | "INTRUSION_ANALYSIS";
export const categoryLabels = {STRUCTURED_ANALYSIS:"Structured Analytical Techniques",INTRUSION_ANALYSIS:"Intrusion & Threat Analysis"} as const;
export const methodCategories = [
  {code:"STRUCTURED_ANALYSIS",title:categoryLabels.STRUCTURED_ANALYSIS,methods:structuredMethodCodes},
  {code:"INTRUSION_ANALYSIS",title:categoryLabels.INTRUSION_ANALYSIS,methods:intrusionMethodCodes},
] as const;
export const sharedEntryKinds = ["MATERIAL","FINDING","FEEDBACK","RELATION"] as const;
const views = ["visual","records","output","history"] as const;
function define(code:AnalyticalMethod,category:AnalyticalCategory,copy:{title:string;purpose:string;output:string},specific:readonly string[],foundationOnly=false){
 return {code,category,...copy,supportedEntryKinds:[...sharedEntryKinds,...specific],supportedViews:views,supportsHistory:true,supportsExport:true,foundationOnly};
}
export const methods = {
 SB:define("SB","STRUCTURED_ANALYSIS",legacy.SB,["IDEA","CONVERSION"]),
 KAC:define("KAC","STRUCTURED_ANALYSIS",legacy.KAC,["ASSUMPTION"]),
 QIC:define("QIC","STRUCTURED_ANALYSIS",legacy.QIC,["QIC_SCOPE","QIC_DIMENSION"]),
 ACH:define("ACH","STRUCTURED_ANALYSIS",legacy.ACH,["ACH_HYPOTHESIS","ACH_EVIDENCE","ACH_CELL","ACH_ASSUMPTION"]),
 ISC:define("ISC","STRUCTURED_ANALYSIS",legacy.ISC,["SIGNPOST","OBSERVATION"]),
 DM:define("DM","INTRUSION_ANALYSIS",{title:"Diamond Model",purpose:"Examine adversary, infrastructure, capability and victim relationships.",output:"Diamond events, evidence, exact-reference pivot, assessed relationships, activity threads and groups."},["DM_EVENT","DM_FEATURE","DM_RELATION","DM_THREAD","DM_GROUP","DM_MEMBERSHIP"]),
 CKC:define("CKC","INTRUSION_ANALYSIS",{title:"Cyber Kill Chain",purpose:"Assess attack phases and opportunities for defensive intervention.",output:"Independent seven-phase assessments, timeline overlay, defensive action matrix and coverage gaps."},["CKC_PHASE_ASSESSMENT","CKC_ACTIVITY","CKC_CONTROL","INTRUSION_LINK"]),
 POP:define("POP","INTRUSION_ANALYSIS",{title:"Pyramid of Pain",purpose:"Evaluate detection targets and adversary disruption opportunities.",output:"Six-tier detection inventory, scoped coverage reviews, telemetry gaps and independent priority assessments."},["POP_DETECTION","POP_COVERAGE_REVIEW","POP_PRIORITY"]),
} as const;
export const methodAllowsEntry=(method:AnalyticalMethod,kind:string)=>methods[method].supportedEntryKinds.includes(kind);
