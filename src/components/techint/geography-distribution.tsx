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
