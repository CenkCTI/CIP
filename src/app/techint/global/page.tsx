import Link from "next/link";
import { GlobalControls, type GlobalView } from "@/components/techint/global-controls";
import { FactualChangesPreview } from "@/components/techint/factual-changes";
import { DiscoverySummary } from "@/components/techint/discovery-summary";
import { SeriesCard,metricLabels } from "@/components/techint/node-global-view";
import { SourceCatalog } from "@/components/techint/source-catalog";
import { VulnerabilityGroups } from "@/components/techint/vulnerability-groups";
import { MalwareGroups } from "@/components/techint/malware-groups";
import { ExploitationSignals } from "@/components/techint/exploitation-signals";
import { MalwareObservationSignals } from "@/components/techint/malware-observation-signals";
import { VulnerabilityPeriodAnalysis } from "@/components/techint/vulnerability-period-analysis";
import { MalwarePeriodAnalysis } from "@/components/techint/malware-period-analysis";
import { InternetInfrastructureLane } from "@/components/techint/internet-infrastructure-lane";
import { OverviewChanges } from "@/components/techint/overview-changes";
import { OverviewObservations } from "@/components/techint/overview-observations";
import { NodeDegradedState } from "@/components/techint/node-degraded-state";
import { globalRangeSchema } from "@/lib/baykush-node/range";
import { VULNERABILITY_MEASUREMENTS,MALWARE_IOC_MEASUREMENTS } from "@/lib/baykush-node/routing";
import * as q from "@/lib/baykush-node/queries";
import { requireUser } from "@/lib/auth";
const titles={overview:"Global Overview",vulnerabilities:"Vulnerabilities",threats:"Threat Intelligence",infrastructure:"Infrastructure & Geography",discovery:"Discovery",profiles:"Investigation Profiles",sources:"Data Sources"} as const;
const value=<T,>(r:PromiseSettledResult<T>)=>r.status==="fulfilled"?r.value:undefined;
export default async function Page({searchParams}:{searchParams:Promise<{range?:string;view?:string}>}){
  await requireUser();
  const query=await searchParams;
  const range=globalRangeSchema.catch("24h").parse(query.range);
  const view:GlobalView=query.view&&Object.hasOwn(titles,query.view)?query.view as GlobalView:"overview";
  const now=new Date();
  let panel;
  if(view==="sources"){
    const [registry,status]=await Promise.allSettled([q.getNodeSources(),q.getNodeSourceStatus(range,now)]);
    panel=<SourceCatalog definitions={value(registry)?.data} statuses={value(status)?.data??[]} registryUnavailable={registry.status==="rejected"} statusUnavailable={status.status==="rejected"} statusGeneratedAt={value(status)?.generatedAt}/>;
  }else if(view==="vulnerabilities"||view==="threats"){
    const vuln=view==="vulnerabilities";
    const [measurements,comparisons]=await Promise.allSettled([vuln?q.getNodeVulnerabilityMeasurements(range,now):q.getNodeThreatMeasurements(range,now),q.getNodeComparisons(range,now,vuln?VULNERABILITY_MEASUREMENTS:MALWARE_IOC_MEASUREMENTS)]);
    const series=value(measurements)?.data??[], items=value(comparisons)?.data??[];
    const unavailable=comparisons.status==="rejected"||Boolean(value(comparisons)?.unavailableMeasurementKeys.length);
    const renderSeries=(s:typeof series[number])=><SeriesCard key={s.measurement.measurementKey} series={s} comparison={items.find(c=>c.measurementKey===s.measurement.measurementKey)}/>;
    panel=vuln?<><ExploitationSignals series={series}/><VulnerabilityPeriodAnalysis series={series} comparisons={items} unavailable={unavailable}/><VulnerabilityGroups series={series} unavailable={measurements.status==="rejected"} renderSeries={renderSeries}/></>:<><MalwareObservationSignals series={series}/><MalwarePeriodAnalysis series={series} comparisons={items} unavailable={unavailable}/><MalwareGroups series={series} unavailable={measurements.status==="rejected"} renderSeries={renderSeries}/></>;
  }else if(view==="infrastructure"){
    const [series,status]=await Promise.allSettled([q.getNodeRoutingMeasurements(range,now),q.getNodeRoutingStatus()]);
    panel=<InternetInfrastructureLane series={value(series)?.data??[]} status={value(status)?.data} statusUnavailable={status.status==="rejected"} measurementsUnavailable={series.status==="rejected"}/>;
  }else if(view==="discovery"){
    const [result]=await Promise.allSettled([q.getNodeDiscoverySummary(range,now)]);
    panel=<DiscoverySummary range={range} data={value(result)?.data} unavailable={result.status==="rejected"}/>;
  }else if(view==="profiles"){
    panel=<section className="card space-y-3"><h2 className="citem-section-title">Explore observed entities</h2><p>Open an entity from Discovery to inspect its related records and provenance. Saved profiles are not yet available.</p><Link className="citem-button" href={`/techint/discovery?range=${range}`}>Open Discovery Workbench</Link></section>;
  }else{
    const [measurements,comparisons,changes]=await Promise.allSettled([q.getNodeMeasurements(range,now),q.getNodeComparisons(range,now),q.getNodeChanges(range,now)]);
    const series=value(measurements)?.data??[],items=value(comparisons)?.data??[];
    panel=<>{measurements.status==="rejected"&&<NodeDegradedState context="CORE MEASUREMENTS"/>}{comparisons.status==="rejected"||value(comparisons)?.unavailableMeasurementKeys.length?<NodeDegradedState context="COMPARISONS"/>:null}<OverviewObservations series={series} labels={metricLabels}/><OverviewChanges comparisons={items} series={series} labels={metricLabels}/><FactualChangesPreview range={range} feed={value(changes)}/></>;
  }
  return <section className="min-w-0 space-y-5"><header className="citem-page-header"><div><p className="citem-eyebrow">CİTEM / Global TechINT</p><h1 className="citem-title">{titles[view]}</h1></div></header><GlobalControls range={range} view={view}/>{panel}</section>;
}
