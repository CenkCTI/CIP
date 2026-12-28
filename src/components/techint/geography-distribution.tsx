import Link from "next/link";
import type { GlobalRange } from "@/lib/baykush-node/range";
import type { NodeGeographyMap } from "@/lib/baykush-node/discovery-schema";
import { formatMeasurement } from "./visual-format";

export function GeographyDistribution({countries}:{countries:Readonly<NodeGeographyMap["countries"]>}){
  if(!countries.length)return <p className="text-sm text-stone-500">No country-level geographic assertions published for this range.</p>;
  const rows=[...countries].sort((a,b)=>b.observedEntityCount-a.observedEntityCount||a.countryCode.localeCompare(b.countryCode,"en"));
  const maximum=rows[0].observedEntityCount;
  return <div className="space-y-3">
    <p className="text-xs text-stone-400">Showing all {formatMeasurement(rows.length)} returned country rows, ordered by entity count. Bars are relative to the largest returned country count, not shares of global activity. Entities and sources may overlap across countries; do not sum these rows.</p>
    <p className="text-xs text-stone-500">Country aggregates do not provide assertion-level timestamps, temporal policy or source identities. Review the exact entity evidence before making historical or source-specific claims.</p>
    <div className="overflow-x-auto rounded border border-stone-800">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <caption className="sr-only">Country distribution of returned geographic assertions</caption>
        <thead className="border-b border-stone-800 text-xs text-stone-400"><tr>
          <th scope="col" className="px-3 py-2">Country</th>
          <th scope="col" className="w-2/5 px-3 py-2">Entities</th>
          <th scope="col" className="px-3 py-2 text-right">Source systems</th>
          <th scope="col" className="px-3 py-2 text-right">Upstream origins</th>
        </tr></thead>
        <tbody className="divide-y divide-stone-800">
          {rows.map(country=><tr key={country.countryCode}>
            <th scope="row" className="px-3 py-3 font-medium text-stone-200"><span className="block">{country.countryName??country.countryCode}</span><span className="text-xs font-normal text-stone-500">{country.countryCode}</span></th>
            <td className="px-3 py-3 text-stone-200">
              <span className="block tabular-nums">{formatMeasurement(country.observedEntityCount)}</span>
              <div aria-hidden="true" className="mt-1 h-1.5 overflow-hidden rounded bg-stone-800"><div data-testid="country-entity-bar" className="h-full rounded bg-amber-400/80" style={{width:`${maximum>0?country.observedEntityCount/maximum*100:0}%`}}/></div>
            </td>
            <td className="px-3 py-3 text-right tabular-nums text-stone-300">{formatMeasurement(country.sourceSystemCount)}</td>
            <td className="px-3 py-3 text-right tabular-nums text-stone-300">{formatMeasurement(country.upstreamOriginCount)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </div>;
}

const geographyLabels = {
  OBSERVED_INFRASTRUCTURE_LOCATION: "Observed infrastructure",
  REPORTED_TARGET: "Reported targets",
  REPORTED_ACTIVITY: "Reported activity",
} as const;
const geographyNotes: Record<NodeGeographyMap["geoClass"], string> = {
  OBSERVED_INFRASTRUCTURE_LOCATION: "Infrastructure location is not operator location.",
  REPORTED_TARGET: "Reported target geography is not proof of compromise.",
  REPORTED_ACTIVITY: "Reported activity geography is not proof of actor presence.",
};
export function InfrastructureTabs({range, geography}: {range: GlobalRange; geography: boolean}) {
  const base = `/techint/global?view=infrastructure&range=${range}`;
  return <nav aria-label="Infrastructure views" className="flex flex-wrap gap-2 border-b border-stone-800 pb-2">
    <Link href={base} aria-current={!geography?"page":undefined} className={!geography?"citem-button":"citem-button-ghost"}>Routing & network</Link>
    <Link href={base+"&section=geography"} aria-current={geography?"page":undefined} className={geography?"citem-button":"citem-button-ghost"}>Geography</Link>
  </nav>;
}
export function InfrastructureGeography({range,geoClass,data,unavailable}: {
  range: GlobalRange; geoClass: NodeGeographyMap["geoClass"]; data?: NodeGeographyMap; unavailable?: boolean;
}) {
  const valid = !unavailable && data?.geoClass === geoClass ? data : undefined;
  return <section className="card min-w-0 space-y-3">
    <h2 className="citem-section-title">Country distribution</h2>
    <nav aria-label="Geographic assertion class" className="flex flex-wrap gap-2">
      {(Object.keys(geographyLabels) as NodeGeographyMap["geoClass"][]).map(key=><Link key={key} href={`/techint/global?view=infrastructure&range=${range}&section=geography&geoClass=${key}`} aria-current={key===geoClass?"page":undefined} className={key===geoClass?"citem-button":"citem-button-ghost"}>{geographyLabels[key]}</Link>)}
    </nav>
    <p className="text-xs text-stone-400">{geographyNotes[geoClass]} Country counts are returned assertions, not attack totals. Current snapshots are not historic locations.</p>
    {valid?<GeographyDistribution countries={valid.countries}/>:<p role="status" className="text-sm text-amber-200">Geography unavailable for the selected assertion class. Missing data is not zero activity.</p>}
  </section>;
}
