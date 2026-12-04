import {readFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {join} from "node:path";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {DetectionOpportunityForm} from "./detection-opportunity-form";
import {enterpriseRelease} from "../../../scripts/attack-catalog-release.mjs";
type Ref=[string,string,string,"detects"|"mitigates"];
async function references(attackId:string):Promise<Ref[]|null>{
 try{
  const data=JSON.parse(gunzipSync(await readFile(join(process.cwd(),"data/attack/defensive-20.1.json.gz")),{maxOutputLength:4000000}).toString("utf8"));
  if(data.release!==enterpriseRelease.version||data.datasetSha256!==enterpriseRelease.datasetSha256)return null;
  return (data.links[attackId]??[]) as Ref[];
 }catch{return null;}
}
export async function DetectionOpportunity({projectId,techniqueId,attackId}:{projectId:string;techniqueId:string;attackId:string}){
 const {supabase}=await requireOwnedProject(projectId);
 const [note,evidence,refs]=await Promise.all([supabase.from("technique_detection_opportunities").select("*").eq("project_id",projectId).eq("mitre_technique_id",techniqueId).maybeSingle(),supabase.from("evidence").select("id,title").eq("project_id",projectId).order("title").limit(200),references(attackId)]);
 return <section className="card space-y-3"><h2 className="text-lg font-semibold">Detection Opportunities</h2>
 <p className="text-sm text-stone-400">Analyst planning only. A note or official strategy does not establish a deployed rule, collected telemetry, tested detection or defensive coverage.</p>
 <h3 className="font-medium">Official defensive references · ATT&amp;CK {enterpriseRelease.version}</h3>
 {refs===null?<p role="status">Defensive reference catalog unavailable.</p>:refs.length?<ul className="space-y-1">{refs.map(([id,name,url,kind])=><li key={id}><a className="text-amber-300 underline" href={url} target="_blank" rel="noreferrer">{id} · {name}</a> <span className="text-xs text-stone-400">{kind==="detects"?"Detection strategy":"Mitigation"}</span></li>)}</ul>:<p className="text-sm text-stone-400">No supported defensive references in this release for this technique.</p>}
 {note.error||evidence.error?<p role="status">Opportunity notes unavailable. Verify migration 099.</p>:<><p className="text-xs text-stone-400">Evidence picker limited to first 200 records. Revision {note.data?.revision??0}.</p><DetectionOpportunityForm key={note.data?.revision??0} projectId={projectId} techniqueId={techniqueId} note={note.data} evidence={evidence.data??[]}/></>}
 </section>;
}
