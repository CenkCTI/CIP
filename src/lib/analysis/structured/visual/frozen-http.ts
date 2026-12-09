import "server-only";
import {createHash,randomUUID} from "node:crypto";
import {z} from "zod";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {createAdminClient} from "@/lib/supabase/admin";
import {analysisDbError,analysisError,privateHeaders,readAnalysisBody} from "../http";
import {freezeConfigSchema,historyBundleSchema,resolveFrozenSelection} from "./history-model";
import {stableJson} from "./judgment-projection";
import {renderSvg} from "./output-render";
import {buildOutput} from "./output-model";
const token=z.string().regex(/^[a-f0-9]{64}$/);
const base={kind:z.enum(["SESSION","JUDGMENT"]),sourceId:z.uuid(),revision:z.number().int().min(1).max(10000),sourceToken:token,config:freezeConfigSchema};
const schema=z.discriminatedUnion("action",[z.strictObject({...base,action:z.literal("PREVIEW")}),z.strictObject({...base,action:z.literal("FREEZE"),receipt:z.strictObject({id:z.uuid(),createdAt:z.iso.datetime(),fingerprint:token}),confirmed:z.literal(true)})]);
const fingerprint=(value:unknown)=>createHash("sha256").update(stableJson(value)).digest("hex");
export async function frozenPost(request:Request,id:string){
 const decoded=await readAnalysisBody(request);if(decoded.error)return decoded.error;
 const parsed=schema.safeParse(decoded.data);if(!parsed.success)return analysisError("Invalid frozen output configuration.",400);
 const d=parsed.data,context=await requireOwnedProject(id).catch(()=>null);if(!context)return analysisError("Investigation not found.",404);
 const result=await context.supabase.rpc("structured_history_read_v1",{p:context.projectId,k:d.kind,s:d.sourceId,r:d.revision});
 if(result.error)return analysisDbError(result.error.code);
 const b=historyBundleSchema.safeParse(result.data);if(!b.success)return analysisError("Historical source unavailable or inconsistent.",422);
 const canonical=b.data.kind==="SESSION"?b.data.session.id:b.data.judgment.judgment_id;
 const project=b.data.kind==="SESSION"?b.data.session.project_id:b.data.judgment.project_id;
 if(b.data.kind!==d.kind||canonical!==d.sourceId||project!==context.projectId||b.data.revision!==d.revision||b.data.token!==d.sourceToken)return analysisError("Historical source changed or does not match preview.",409);
 try{
  const receipt=d.action==="PREVIEW"?{id:randomUUID(),createdAt:new Date().toISOString()}:d.receipt;
  if(d.action==="FREEZE"&&(Date.now()-Date.parse(receipt.createdAt)>30*60*1000||Date.parse(receipt.createdAt)>Date.now()+5000))return analysisError("Preview expired. Generate a new preview.",409);
  const resolved=resolveFrozenSelection(b.data,d.config);
  const output=buildOutput(resolved.source,resolved.c,resolved.settings,receipt.createdAt,receipt.id,"FROZEN");
  // Validate exactly the same renderer bounds as the inspected preview.
  renderSvg(output);
  const hash=fingerprint(output);
  if(d.action==="PREVIEW")return Response.json({output,receipt:{...receipt,fingerprint:hash}},{headers:privateHeaders});
  if(hash!==d.receipt.fingerprint)return analysisError("Preview differs from the resolved canonical output. Regenerate and inspect.",409);
  // Browser cannot submit an authoritative payload. Only this authenticated server route
  // has access to the service-only writer; DB rechecks owner and exact source token.
  const saved=await createAdminClient().rpc("structured_frozen_commit_v1",{p:context.projectId,a:context.user.id,k:d.kind,s:d.sourceId,r:d.revision,token:b.data.token,packet:output,selection:resolved.selection});
  if(saved.error||saved.data!==output.outputId)return analysisDbError(saved.error?.code);
  return Response.json({id:output.outputId},{headers:privateHeaders});
 }catch(e){if(e instanceof Error&&e.message==="service_role_not_configured")return analysisError("Frozen storage is not configured on this server.",503);return analysisError("Cannot generate this bounded historical output. Select a smaller section or another visualization.",422);}
}
