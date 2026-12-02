import {describe,it,expect} from "vitest";
import {parseQueueFilters,queueHref} from "@/lib/processing/queue-filters";
describe("processing queue filters",()=>{
  it("uses safe defaults for missing and invalid parameters",()=>{
    expect(parseQueueFilters({})).toMatchObject({state:"UNPROCESSED",page:1,source:"",quality:""});
    expect(parseQueueFilters({state:"bad",page:"-4",source:"bad",quality:"1",q:["a","b"]})).toMatchObject({state:"UNPROCESSED",page:1,source:"",quality:"",q:""});
  });
  it("preserves valid filters across pagination",()=>{
    const f=parseQueueFilters({state:"ALL",quality:"stale",output:"MITRE_TECHNIQUE",mitre:"yes",q:"PowerShell & scripts",page:"2"});
    const url=new URL(queueHref("project",f,3),"https://citem.test");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("q")).toBe("PowerShell & scripts");
    expect(url.searchParams.get("quality")).toBe("stale");
    expect(url.searchParams.get("output")).toBe("MITRE_TECHNIQUE");
  });
});
