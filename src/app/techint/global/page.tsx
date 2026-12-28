import { redirect } from "next/navigation";
import { InvestigationProfiles, profileLookupHref } from "@/components/techint/investigation-profiles";
import { InfrastructureTabs, InfrastructureGeography } from "@/components/techint/geography-distribution";
import { geographyMapSchema } from "@/lib/baykush-node/discovery-schema";
import { WorkspaceTabs,RecordExplorer,vulnerabilitySources,threatSources } from "@/components/techint/record-explorer";
import { resolveGlobalRange } from "@/lib/baykush-node/range";
import { RecentIntelligence } from "@/components/techint/recent-intelligence";
import { GlobalControls, type GlobalView } from "@/components/techint/global-controls";
import { FactualChangesPreview } from "@/components/techint/factual-changes";
import { DiscoveryTabs, DiscoveryWorkbench, parseDiscoverySection } from "@/components/techint/discovery-workbench";
import { DiscoverySummary } from "@/components/techint/discovery-summary";
import { SeriesCard } from "@/components/techint/node-global-view";
import { SourceCatalog, SourceTabs, parseSourceSection } from "@/components/techint/source-catalog";
import { VulnerabilityGroups } from "@/components/techint/vulnerability-groups";
import { MalwareGroups } from "@/components/techint/malware-groups";
import { ExploitationSignals } from "@/components/techint/exploitation-signals";
import { MalwareObservationSignals } from "@/components/techint/malware-observation-signals";
import { VulnerabilityPeriodAnalysis } from "@/components/techint/vulnerability-period-analysis";
import { MalwarePeriodAnalysis } from "@/components/techint/malware-period-analysis";
import { InternetInfrastructureLane } from "@/components/techint/internet-infrastructure-lane";
import { GlobalOverviewDashboard,overviewKeys } from "@/components/techint/global-overview-dashboard";
import { globalRangeSchema } from "@/lib/baykush-node/range";
import { VULNERABILITY_MEASUREMENTS,MALWARE_IOC_MEASUREMENTS } from "@/lib/baykush-node/routing";
import * as q from "@/lib/baykush-node/queries";
import { requireUser } from "@/lib/auth";
const titles={overview:"Global Overview",vulnerabilities:"Vulnerabilities",threats:"Threat Intelligence",infrastructure:"Infrastructure & Geography",discovery:"Discovery",profiles:"Investigation Profiles",sources:"Data Sources"} as const;
const value=<T,>(r:PromiseSettledResult<T>)=>r.status==="fulfilled"?r.value:undefined;
export default async function Page({searchParams}:{searchParams:Promise<{range?:string;view?:string;source?:string;q?:string;section?:string;geoClass?:string;entityType?:string;entityKey?:string}>}){
  await requireUser();
  const query=await searchParams;
  const range=globalRangeSchema.catch("24h").parse(query.range);
  const view:GlobalView=query.view&&Object.hasOwn(titles,query.view)?query.view as GlobalView:"overview";
  const now=new Date();
  let panel;
  let rangeParams="";
  if(view==="sources"){
    const section=parseSourceSection(query.section);
    rangeParams=`&section=${section}`;
    const [registry,status]=await Promise.allSettled([q.getNodeSources(),q.getNodeSourceStatus(range,now)]);
    panel=<><SourceTabs range={range} section={section}/><SourceCatalog section={section} definitions={value(registry)?.data} statuses={value(status)?.data??[]} registryUnavailable={registry.status==="rejected"} statusUnavailable={status.status==="rejected"} statusGeneratedAt={value(status)?.generatedAt}/></>;
  }else if(view==="vulnerabilities"||view==="threats"){
    const vuln=view==="vulnerabilities";
    const source=(vuln?vulnerabilitySources:threatSources).find(([key])=>key===query.source)?.[0];
    if(source){
      const filter=typeof query.q==="string"?query.q.slice(0,128):"";
      rangeParams="&"+new URLSearchParams({source,...(filter?{q:filter}:{})}).toString();
      const {from,to}=resolveGlobalRange(range,now);
      const [records]=await Promise.allSettled([q.getNodeRecords(new URLSearchParams({sourceKey:source,from,to,limit:"50"}).toString())]);
      panel=<><WorkspaceTabs view={view} range={range} source={source}/><RecordExplorer records={value(records)?.data??[]} source={source} view={view} range={range} query={filter} unavailable={records.status==="rejected"} truncated={Boolean(value(records)?.meta?.nextCursor)}/></>;
    }else{
    const [measurements,comparisons]=await Promise.allSettled([vuln?q.getNodeVulnerabilityMeasurements(range,now):q.getNodeThreatMeasurements(range,now),q.getNodeComparisons(range,now,vuln?VULNERABILITY_MEASUREMENTS:MALWARE_IOC_MEASUREMENTS)]);
    const series=value(measurements)?.data??[], items=value(comparisons)?.data??[];
    const unavailable=comparisons.status==="rejected"||Boolean(value(comparisons)?.unavailableMeasurementKeys.length);
    const renderSeries=(s:typeof series[number])=><SeriesCard key={s.measurement.measurementKey} series={s} comparison={items.find(c=>c.measurementKey===s.measurement.measurementKey)}/>;
    panel=vuln?<><ExploitationSignals series={series}/><VulnerabilityPeriodAnalysis series={series} comparisons={items} unavailable={unavailable}/><VulnerabilityGroups series={series} unavailable={measurements.status==="rejected"} renderSeries={renderSeries}/></>:<><MalwareObservationSignals series={series}/><MalwarePeriodAnalysis series={series} comparisons={items} unavailable={unavailable}/><MalwareGroups series={series} unavailable={measurements.status==="rejected"} renderSeries={renderSeries}/></>;
    panel=<><WorkspaceTabs view={view} range={range}/>{panel}</>;
    }
  }else if(view==="infrastructure"){
    const geography=query.section==="geography";
    if(geography){
      const geoClass=geographyMapSchema.shape.geoClass.catch("OBSERVED_INFRASTRUCTURE_LOCATION").parse(query.geoClass);
      rangeParams=`&section=geography&geoClass=${geoClass}`;
      const [result]=await Promise.allSettled([q.getNodeGeographyMap(range,geoClass,now)]);
      panel=<InfrastructureGeography range={range} geoClass={geoClass} data={value(result)?.data} unavailable={result.status==="rejected"}/>;
    }else{
      const [series,status]=await Promise.allSettled([q.getNodeRoutingMeasurements(range,now),q.getNodeRoutingStatus()]);
      panel=<InternetInfrastructureLane series={value(series)?.data??[]} status={value(status)?.data} statusUnavailable={status.status==="rejected"} measurementsUnavailable={series.status==="rejected"}/>;
    }
    panel=<><InfrastructureTabs range={range} geography={geography}/>{panel}</>;
  }else if(view==="discovery"){
    const section=parseDiscoverySection(query.section);
    rangeParams=`&section=${section}`;
    switch(section){
      case "convergence":{
        const [result]=await Promise.allSettled([q.getNodeConvergence(range,now)]);
        panel=<DiscoveryWorkbench range={range} section={section} convergence={value(result)?.data} convergenceUnavailable={result.status==="rejected"}/>;
        break;
      }
      case "new-entities":{
        const [result]=await Promise.allSettled([q.getNodeNewEntities(range,now)]);
        panel=<DiscoveryWorkbench range={range} section={section} newEntities={value(result)?.data} newEntitiesUnavailable={result.status==="rejected"}/>;
        break;
      }
      case "composition":{
        const [result]=await Promise.allSettled([q.getNodeComposition(range,now)]);
        panel=<DiscoveryWorkbench range={range} section={section} composition={value(result)?.data} compositionUnavailable={result.status==="rejected"}/>;
        break;
      }
      case "top-movers":{
        const [result]=await Promise.allSettled([q.getNodeTopMovers(range,now)]);
        panel=<DiscoveryWorkbench range={range} section={section} topMovers={value(result)?.data} topMoversUnavailable={result.status==="rejected"}/>;
        break;
      }
      default:{
        const [result]=await Promise.allSettled([q.getNodeDiscoverySummary(range,now)]);
        panel=<DiscoverySummary range={range} data={value(result)?.data} unavailable={result.status==="rejected"} integrated/>;
      }
    }
    panel=<><DiscoveryTabs range={range} section={section}/>{panel}</>;
  }else if(view==="profiles"){
    const submitted=query.entityType!==undefined||query.entityKey!==undefined;
    const href=profileLookupHref(query.entityType,query.entityKey,range);
    if(href)redirect(href);
    panel=<InvestigationProfiles range={range} entityType={typeof query.entityType==="string"?query.entityType:undefined} entityKey={typeof query.entityKey==="string"?query.entityKey:undefined} invalid={submitted}/>;
  }else{
    const [measurements,comparisons,changes,status,discovery,records]=await Promise.allSettled([q.getNodeOverviewMeasurements(range,now),q.getNodeComparisons(range,now,overviewKeys),q.getNodeChanges(range,now),q.getNodeSourceStatus(range,now),q.getNodeDiscoverySummary(range,now),q.getNodeRecentRecords(range,now)]);
    panel=<><GlobalOverviewDashboard range={range} series={value(measurements)?.data??[]} comparisons={value(comparisons)?.data??[]} sources={value(status)?.data} sourceTime={value(status)?.generatedAt} newEntities={value(discovery)?.data.newEntityCount} measurementsUnavailable={measurements.status==="rejected"} comparisonsUnavailable={comparisons.status==="rejected"||Boolean(value(comparisons)?.unavailableMeasurementKeys.length)}/><RecentIntelligence groups={value(records)??[]} comparisons={value(comparisons)?.data??[]} range={range}/><FactualChangesPreview range={range} feed={value(changes)}/></>;
  }
  return <section className="min-w-0 space-y-5"><header className="citem-page-header"><div><p className="citem-eyebrow">CİTEM / Global TechINT</p><h1 className="citem-title">{titles[view]}</h1></div></header><GlobalControls range={range} view={view} rangeParams={rangeParams}/>{panel}</section>;
}
