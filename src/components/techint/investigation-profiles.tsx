import Link from "next/link";
import type { GlobalRange } from "@/lib/baykush-node/range";
import { discoveryEntityHref } from "./entity-review";

const profileTypes = [
  ["CVE","CVE identifier"],["IP","IP address"],["DOMAIN","Domain"],["URL","URL"],
  ["HASH","Generic hash"],["MD5","MD5"],["SHA1","SHA-1"],["SHA256","SHA-256"],["SHA512","SHA-512"],
] as const;
export type ProfileType = typeof profileTypes[number][0];
export function parseProfileLookup(type:unknown,key:unknown){
  const validType=profileTypes.find(([value])=>value===type)?.[0];
  if(!validType||typeof key!=="string"||!key.trim()||key.length>2048||key!==key.trim()||/[\u0000-\u001f\u007f]/.test(key)||key==="."||key==="..")return null;
  try { encodeURIComponent(key); } catch { return null; }
  return {type:validType,key};
}
export function profileLookupHref(type:unknown,key:unknown,range:GlobalRange){
  const lookup=parseProfileLookup(type,key);
  return lookup?discoveryEntityHref(lookup.type,lookup.key,range):null;
}
export function InvestigationProfiles({range,entityType,entityKey,invalid=false}:{
  range:GlobalRange;entityType?:string;entityKey?:string;invalid?:boolean;
}){
  const selected=profileTypes.find(([value])=>value===entityType)?.[0]??"CVE";
  return <section className="space-y-4">
    <section className="card min-w-0 space-y-4">
      <div><h2 className="citem-section-title">Open an entity profile</h2><p className="mt-1 text-sm text-stone-400">Enter an exact canonical identifier and its entity type. This is not a partial-text search or an external lookup.</p></div>
      <form method="get" action="/techint/global" className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] md:items-end">
        <input type="hidden" name="view" value="profiles"/><input type="hidden" name="range" value={range}/>
        <label className="space-y-1 text-sm"><span className="block text-stone-400">Entity type</span><select name="entityType" defaultValue={selected} className="w-full rounded border border-stone-700 bg-stone-900 px-3 py-2">{profileTypes.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label className="min-w-0 space-y-1 text-sm"><span className="block text-stone-400">Canonical key</span><input name="entityKey" required maxLength={2048} defaultValue={entityKey?.slice(0,2048)??""} placeholder="Exact identifier" className="w-full rounded border border-stone-700 bg-transparent px-3 py-2" aria-invalid={invalid} aria-describedby={invalid?"profile-input-error":"profile-input-help"}/></label>
        <button type="submit" className="citem-button">Open profile</button>
      </form>
      {invalid&&<p id="profile-input-error" role="alert" className="text-sm text-amber-200">Choose a supported entity type and enter a non-empty exact key without surrounding whitespace or control characters.</p>}
      <p id="profile-input-help" className="text-xs text-stone-400">Use the canonical key as observed in Discovery; case, URL path and query are preserved. The selected range is for navigation, not a filter on entity evidence.</p>
    </section>
    <section className="card space-y-3"><h2 className="citem-section-title">Explore observed entities</h2><p className="text-sm text-stone-400">Review related records, lineage and geographic assertions, plus RIPE routing context for IP addresses. A profile is a read-only evidence view; saved profiles and watchlists are not available.</p>
      <div className="flex flex-wrap gap-2"><Link className="citem-button-ghost" href={`/techint/global?view=discovery&range=${range}&section=new-entities`}>New entities</Link><Link className="citem-button-ghost" href={`/techint/global?view=discovery&range=${range}&section=convergence`}>Convergence</Link><Link className="citem-button-ghost" href={`/techint/global?view=discovery&range=${range}&section=top-movers`}>Top movers</Link></div>
    </section>
  </section>;
}
