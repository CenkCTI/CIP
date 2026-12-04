import Link from "next/link";
import {notFound} from "next/navigation";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {getEnterpriseCatalog} from "@/lib/attack/catalog/server";
export default async function AttackExportPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const context=await requireOwnedProject(id).catch(()=>notFound());
 const [rows,installed]=await Promise.all([context.supabase.from("mitre_techniques").select("id,technique_id,technique_name",{count:"exact"}).eq("project_id",id).order("technique_id").limit(900),getEnterpriseCatalog()]);
 if(rows.error||installed.status!=="AVAILABLE"||!installed.catalog)return <p role="alert">Navigator export unavailable.</p>;
 const active=new Set((installed.catalog.techniques as {attackId:string;revoked:boolean;deprecated:boolean}[]).filter(t=>!t.revoked&&!t.deprecated).map(t=>t.attackId));
 return <section className="card space-y-4"><Link className="text-amber-300" href={`/projects/${id}?tab=mitre`}>← Adversary Behavior Analysis</Link>
 <h1 className="text-xl font-semibold">ATT&amp;CK Navigator export</h1>
 <p className="text-sm text-stone-400">Layer 4.5 · Enterprise {installed.catalog.release.version}. Select techniques. The file includes the Investigation name, official IDs and display categories, not source passages, private URLs, evidence, notes or rationale. No external upload.</p>
 <p className="text-xs text-stone-400">Unknown, revoked and deprecated techniques are excluded. Colors are not coverage, confidence or probability.</p>
 {(rows.count??0)>900&&<p role="alert">Showing first 900 Investigation records. The list is partial.</p>}
 <form method="post" action={`/api/projects/${id}/attack-export`} className="space-y-3">
 <div className="max-h-96 overflow-auto space-y-1">{(rows.data??[]).map(t=><label key={t.id} className="block rounded border border-stone-800 p-2 text-sm"><input type="checkbox" name="technique" value={t.id} disabled={!active.has(t.technique_id)} className="mr-2"/>{t.technique_id} · {t.technique_name}{!active.has(t.technique_id)?" · Excluded (historical or unknown)":""}</label>)}</div>
 <label className="block text-sm"><input type="checkbox" name="confirm" value="yes" required className="mr-2"/>I approve exporting the Investigation name and selected categories to a local JSON file.</label>
 <button className="citem-button" type="submit">Download selected layer</button></form></section>;
}
