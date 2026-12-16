import type { FusionInventoryItem } from "./types";

export type QuickReadingSection = { label: string; text: string };
export type QuickReadingExtras = Record<string, QuickReadingSection[]>;
export const fusionRecordKey = (item: Pick<FusionInventoryItem,"record_type"|"record_id">) =>
  `${item.record_type}:${item.record_id}`;

const headings: Record<string,string> = {
  SOURCE:"Source description", SOURCE_ASSET:"File information", SOURCE_NOTE:"Source note",
  ANNOTATION:"Analyst note", SOURCE_CLAIM:"Source claim", ATTRIBUTION_CLAIM:"Attribution claim",
  RESEARCH_NOTE:"Research note", EVIDENCE:"Evidence description", TIMELINE_EVENT:"Event description",
  ACTOR:"Actor description", CAMPAIGN:"Campaign description", INDICATOR:"Source / indicator context",
  MALWARE:"Malware description", CVE:"Vulnerability description", MITRE:"Technique description",
  COUNTRY_NOTE:"Country note", INFORMATION_GAP:"Information gap", COLLECTION_REQUIREMENT:"Collection requirement",
};
const fields: Record<string, [string,string][]> = {
  SOURCE:[["publisher","Publisher"],["sourceType","Source type"]],
  SOURCE_ASSET:[["mimeType","MIME type"],["size","Bytes"],["sha256","SHA-256"],["assetRole","Asset role"],["state","State"]],
  ANNOTATION:[["page","Page"],["annotationType","Annotation type"]],
  SOURCE_CLAIM:[["claimKind","Claim kind"]],
  ATTRIBUTION_CLAIM:[["claimedActor","Claimed actor"]],
  RESEARCH_NOTE:[["tags","Tags"]],
  EVIDENCE:[["evidenceType","Evidence type"],["fileName","File name"],["mimeType","MIME type"]],
  TIMELINE_EVENT:[["eventDate","Event date"],["relatedEntityType","Related entity type"]],
  ACTOR:[["aliases","Aliases"],["countryLabel","Reported country"]],
  CAMPAIGN:[["startDate","Start date"],["endDate","End date"]],
  INDICATOR:[["type","Indicator type"],["confidence","Recorded confidence"]],
  MALWARE:[["family","Family"]],
  CVE:[["severity","Severity"],["exploitStatus","Exploit status"]],
  MITRE:[["tactic","Tactic"]],
  INFORMATION_GAP:[["status","Status"]],
  COLLECTION_REQUIREMENT:[["status","Status"]],
};
const text = (value:unknown):string =>
  typeof value==="string"?value.trim():typeof value==="number"?String(value):
  Array.isArray(value)?value.filter((v):v is string=>typeof v==="string").join(", "):"";

export function quickReadingHeading(item:FusionInventoryItem):string {
  return headings[item.record_type]??"Record description";
}
export function quickReadingSections(item:FusionInventoryItem, extras?:QuickReadingSection[]):QuickReadingSection[] {
  const sections:QuickReadingSection[]=[];
  const primary= item.record_type==="ANNOTATION"
    ? text(item.metadata?.comment)||text(item.summary)
    : text(item.summary)||text(item.preview_text);
  const expanded=extras??[];
  const label=quickReadingHeading(item);
  // A full research note replaces the truncated inventory preview.
  if(primary&&!expanded.some(s=>s.label===label&&s.text.trim())) sections.push({label,text:primary});
  if(item.record_type==="ANNOTATION"&&!primary)sections.push({label,text:"No analyst note recorded."});
  if(item.record_type==="ANNOTATION"){
    const passage=text(item.metadata?.selectedText)||text(item.preview_text);
    if(passage) sections.push({label:"Original source passage",text:passage});
  }
  for(const entry of expanded)if(entry.text.trim())sections.push(entry);
  const metadata=(fields[item.record_type]??[]).flatMap(([key,name])=>{
    const value=text(item.metadata?.[key]);return value?[`${name}: ${value}`]:[];
  });
  if(metadata.length)sections.push({label:"Record context",text:metadata.join(" · ")});
  if(!sections.length)sections.push({label,text:"No additional description recorded."});
  return sections;
}
