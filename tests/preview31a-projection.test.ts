import { describe,expect,it } from "vitest";
import { filterRecords,graphNeighborhood,projectSession,visualProjectionSchema } from "@/lib/analysis/structured/visual/projection";
import type { AnalysisEntry,AnalysisSession,Material } from "@/lib/analysis/structured/schema";

const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const session:AnalysisSession={id:id(1),project_id:id(2),method:"SB",title:"Synthetic analytical question",question:"What explains the activity?",question_id:null,objective:"",scope:"Synthetic records",limitations:"",status:"IN_PROGRESS",review_on:null,revision:7,updated_at:"2026-12-04T00:00:00Z"};
const entry=(n:number,kind:string,data:Record<string,unknown>,extra:Partial<AnalysisEntry>={}):AnalysisEntry=>({id:id(n),session_id:session.id,kind,data,archived:false,revision:1,updated_at:session.updated_at,...extra});
const basis:Material={id:id(90),type:"BEHAVIOR_ASSESSMENT",label:"Synthetic assessment",version:id(91),availability:"AVAILABLE",status:"ASSESSED",source:null,annotation:null,assertion:null,lineage:null,attack:{assessmentRevision:2,context:"Analyst interpretation"}};
const material=entry(3,"MATERIAL",{basis,role:"CONTEXT",reason:"",secret:"DO NOT PROJECT"});
const idea=entry(4,"IDEA",{statement:"Possible explanation",status:"UNREVIEWED",category:"OTHER",material:[id(3),id(99)],related:[]});

describe("shared visual projection",()=>{
  it("is deterministic, deduplicates identity, preserves explicit relations and reports missing references",()=>{
    const a=projectSession(session,[idea,material,idea],new Map([[material.id,basis]]));
    const b=projectSession(session,[material,idea],new Map([[material.id,basis]]));
    expect(a).toEqual(b);
    if(a.status!=="ready")throw new Error("expected ready");
    expect(a.groups.data.records).toHaveLength(2);
    expect(a.relationships.data.edges).toEqual([{from:idea.id,to:material.id,role:"LINKED_MATERIAL"}]);
    expect(a.relationships.data.unresolvedLinks).toBe(1);
    expect(a.groups.sourceRevision).toBe(7);
    expect(visualProjectionSchema.safeParse(a.groups).success).toBe(true);
    expect(JSON.stringify(a)).not.toContain("DO NOT PROJECT");
  });
  it("does not create edges from shared session membership or wrong target kinds",()=>{
    const other=entry(5,"IDEA",{statement:"Other",material:[idea.id]});
    const result=projectSession(session,[other,idea],new Map());
    if(result.status!=="ready")throw new Error("expected ready");
    expect(result.relationships.data.edges).toEqual([]);
    expect(result.relationships.data.unresolvedLinks).toBe(3);
  });
  it("distinguishes empty, archived, unavailable and conflicting/cross-session inputs",()=>{
    expect(projectSession(session,[],new Map()).status).toBe("empty");
    expect(projectSession(session,[{...idea,archived:true}],new Map()).status).toBe("empty");
    expect(projectSession(session,[{...idea,session_id:id(80)}],new Map()).status).toBe("unavailable");
    expect(projectSession(session,[idea,{...idea,revision:2}],new Map()).status).toBe("unavailable");
  });
  it("retains pinned and current material versions and does not invent a review result when unavailable",()=>{
    const unknown=projectSession(session,[material],null);
    const changed=projectSession(session,[material],new Map([[material.id,{...basis,version:id(92)}]]));
    if(unknown.status!=="ready"||changed.status!=="ready")throw new Error("expected ready");
    expect(unknown.groups.data.records[0].review).toBe("UNKNOWN");
    expect(changed.groups.data.records[0].review).toBe("REQUIRED");
    expect(changed.groups.data.records[0].details).toContainEqual({label:"Pinned version",value:id(91)});
    expect(changed.groups.data.records[0].details).toContainEqual({label:"Current version",value:id(92)});
  });
  it("retains explicit ACH evidence-to-finding basis links",()=>{
    const finding=entry(5,"FINDING",{title:"Analyst finding"});
    const evidence=entry(6,"ACH_EVIDENCE",{statement:"Observation",material:[finding.id]});
    const result=projectSession({...session,method:"ACH"},[finding,evidence],new Map());
    if(result.status!=="ready")throw new Error("expected ready");
    expect(result.relationships.data.edges).toEqual([{from:evidence.id,to:finding.id,role:"EVIDENCE_BASIS"}]);
  });
  it("rejects malformed visual contracts and inconsistent graph or group identities",()=>{
    const result=projectSession(session,[idea,material],new Map());
    if(result.status!=="ready")throw new Error("expected ready");
    expect(visualProjectionSchema.safeParse({...result.groups,data:{...result.groups.data,groups:[]}}).success).toBe(false);
    expect(visualProjectionSchema.safeParse({...result.relationships,data:{...result.relationships.data,edges:[{from:idea.id,to:id(999),role:"LINKED_MATERIAL"}]}}).success).toBe(false);
  });
  it("discloses projection-level bounds for large valid reference lists",()=>{
    const others=Array.from({length:100},(_,i)=>entry(100+i,"IDEA",{statement:"Idea "+i}));
    const origin=entry(5,"IDEA",{statement:"Origin",related:others.map(e=>e.id)});
    const result=projectSession(session,[origin,...others],new Map());
    if(result.status!=="ready")throw new Error("expected ready");
    expect(result.relationships.data.edges).toHaveLength(24);
    expect(result.relationships.data.omittedLinks).toBe(76);
    expect(result.groups.data.records).toHaveLength(101);
  });
  it("bounds dense graph edges without deleting the canonical links",()=>{
    const dense=Array.from({length:20},(_,i)=>entry(100+i,"IDEA",{statement:"Idea "+i,related:Array.from({length:20},(_,j)=>id(100+j)).filter(v=>v!==id(100+i))}));
    const result=projectSession(session,dense,new Map());
    if(result.status!=="ready")throw new Error("expected ready");
    const graph=graphNeighborhood(result.relationships,new Set(dense.map(e=>e.id)),null);
    expect(result.relationships.data.edges).toHaveLength(380);
    expect(graph.edges).toHaveLength(120);
    expect(graph.omittedEdges).toBe(260);
  });
  it("keeps local filters and bounded graph neighborhoods separate from the canonical projection",()=>{
    const entries=Array.from({length:300},(_,i)=>entry(i+100,"IDEA",{statement:"Idea "+i,status:"UNREVIEWED"}));
    const result=projectSession(session,entries,new Map());
    if(result.status!=="ready")throw new Error("expected ready");
    const before=JSON.stringify(result);
    const matching=filterRecords(result.groups.data.records,"idea","IDEA");
    const graph=graphNeighborhood(result.relationships,new Set(matching.map(r=>r.id)),null);
    expect(graph.nodes).toHaveLength(48);
    expect(graph.omitted).toBe(252);
    expect(graphNeighborhood(result.relationships,new Set(matching.map(r=>r.id)),matching[0].id).nodes).toHaveLength(1);
    expect(JSON.stringify(result)).toBe(before);
  });
});
