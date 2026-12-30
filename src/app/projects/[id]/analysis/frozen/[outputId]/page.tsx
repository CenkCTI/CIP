import Link from "next/link";
import {notFound} from "next/navigation";
import {z} from "zod";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {analyticalOutputSchema} from "@/lib/analysis/structured/visual/output-model";
import {FrozenOutputView,FrozenFreshness} from "@/components/analysis/structured/visual/frozen-output-view";
const fresh=z.object({latestRevision:z.number().int().nullable(),historical:z.boolean(),reviewRequired:z.boolean(),changedDependencies:z.number().int().nonnegative(),unavailableDependencies:z.number().int().nonnegative(),scope:z.string()});
export default async function FrozenDetail({params}:{params:Promise<{id:string;outputId:string}>}){
 const {id,outputId}=await params;if(!z.uuid().safeParse(outputId).success)notFound();
 const {projectId,supabase}=await requireOwnedProject(id).catch(()=>notFound()),root="/projects/"+projectId+"/analysis";
 const r=await supabase.from("structured_frozen_outputs").select("id,source_kind,session_id,judgment_id,source_revision,renderer_version,schema_version,content_fingerprint,payload").eq("project_id",projectId).eq("id",outputId).maybeSingle();
 if(r.error)return <p role="alert" className="card">Frozen storage unavailable.</p>;if(!r.data)notFound();
 const packet=analyticalOutputSchema.safeParse(r.data.payload);
 if(!packet.success||packet.data.captureMode!=="FROZEN"||packet.data.outputId!==r.data.id||packet.data.source.revision!==r.data.source_revision||r.data.renderer_version!==(packet.data.rendererVersion??1)||r.data.schema_version!==1)return <p role="alert" className="card">Stored output schema unavailable. No live substitution.</p>;
 const result=await supabase.rpc("structured_frozen_freshness_v1",{p:projectId,o:outputId});const parsed=fresh.safeParse(result.data);
 return <section className="mx-auto max-w-5xl space-y-3"><header className="card space-y-2"><div className="flex gap-3 text-xs"><Link className="text-amber-300 underline" href={root+"/frozen"}>Frozen outputs library</Link><Link className="text-amber-300 underline" href={root+"/history/"+r.data.source_kind.toLowerCase()+"/"+(r.data.session_id??r.data.judgment_id)+"?revision="+r.data.source_revision}>Original saved revision</Link></div><h1 className="font-semibold text-xl">{packet.data.title}</h1></header><FrozenFreshness freshness={!result.error&&parsed.success?parsed.data:null}/><FrozenOutputView output={packet.data} fingerprint={r.data.content_fingerprint}/></section>;
}
