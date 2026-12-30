import { SendToAnalysis } from "@/components/analysis/structured/send-to-analysis";
import Link from "next/link";
import { TaskWorkspace } from "@/components/tasks/task-workspace";
import { stepSchema, type Task, type ResearchLink, type Catalog } from "@/lib/workspace/task-workspace";
import { InvestigationDirectionWorkspace } from "@/components/investigations/direction-workspace";
import { KnowledgeGraph } from "@/components/graph/knowledge-graph";
import { InfrastructureWorkspace } from "@/components/infrastructure/infrastructure-workspace";
import { notFound, redirect } from "next/navigation";
import { deleteProject, updateProject } from "@/app/actions";
import { ProjectForm } from "@/components/project-form";
import { CtiDelete, CtiForm } from "@/components/cti-forms";
import { reportStatuses, reportTypes } from "@/lib/reports/schema";
import { ReportCreate } from "@/components/reports/report-create";
import { AiWorkspace } from "@/components/ai/ai-workspace";
import {
  DeleteEvidence,
  DeleteNote,
  DeleteTask,
  EvidenceDownload,
  EvidenceEdit,
  EvidenceUpload,
  EvidenceUrlCreate,
  NoteCreate,
  NoteEdit,
  TaskCreate,
  TaskEdit,
  TaskMove,
} from "@/components/workspace-forms";
import { requireUser } from "@/lib/auth";
import { ctiDetailPath } from "@/lib/cti-schema";
import {
  filterActors,
  filterCampaigns,
  filterCves,
  filterIndicators,
  filterMalware,
  filterMitre,
  type CtiSearchParams,
} from "@/lib/cti-filters";
import type { Project } from "@/lib/projects/schema";
import {
  evidenceTypes,
  taskPriorities,
  taskStatuses,
} from "@/lib/workspace/schema";
import { validTimelineDate } from "@/lib/reconstruction/presentation";
import { LinkedOsint } from "@/components/osint/linked-osint";
import { TimelineEventModal } from "@/components/timeline/timeline-event-modal";
import { ActorDirectory } from "@/components/actors/actor-workspace";
import { CampaignDirectory } from "@/components/campaigns/campaign-workspace";
import { MalwareDirectory } from "@/components/malware/malware-workspace";
import { timelinePhaseLabel, timelineTimeLabel } from "@/lib/timeline/presentation";
import { loadAttackWorkspace } from "@/lib/attack/workspace";
import { AdversaryBehaviorWorkspace } from "@/components/attack/adversary-behavior-workspace";

type SP = CtiSearchParams & {
  tab?: string;
  task?: string;
  status?: string;
  priority?: string;
  deadline?: string;
  deleted?: string;
  relationships?: string;
  basis?: string;
  activity_phase?: string;
  assessment_status?: string;
  order?: string;
  campaign_id?: string;
  start_date?: string;
  end_date?: string;
};
type Row = Record<string, unknown>;
const ss = (v: unknown) => String(v ?? "");
const aa = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
const tabs = [
  "overview",
  "notes",
  "evidence",
  "timeline",
  "tasks",
  "actors",
  "campaigns",
  "indicators",
  "malware",
  "cves",
  "mitre",
  "reports",
  "infrastructure",
  "graph",
  "ai",
];
function tagText(a: unknown) {
  return aa(a).join(", ");
}
function filtered(rows: Row[], sp: SP, fields: string[]) {
  let r = rows;
  const q = sp.q?.toLowerCase();
  if (q)
    r = r.filter(
      (x) =>
        fields.some((f) => ss(x[f]).toLowerCase().includes(q)) ||
        aa(x.tags).join(" ").toLowerCase().includes(q),
    );
  if (sp.tag) r = r.filter((x) => aa(x.tags).includes(sp.tag!));
  return r;
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SP>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (sp.tab === "research-feeds") redirect("/osint");
  const tab = tabs.includes(sp.tab || "") ? sp.tab! : "overview";
  const { supabase } = await requireUser();
  const { data: project, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .single<Project>();
  if (error || !project) notFound();

  if (sp.tab === undefined) {
    return (
      <section className="mx-auto max-w-6xl" aria-label="Intelligence Direction">
        <InvestigationDirectionWorkspace key={id} project={project} />
      </section>
    );
  }

  if (tab === "tasks") {
    const [taskResult, linksResult, noteResult, sourceResult, evidenceResult, questionResult, requirementResult] = await Promise.all([
      supabase.from("project_tasks").select("*").eq("project_id", id).order("updated_at", { ascending: false }),
      supabase.from("project_task_links").select("*").eq("project_id", id),
      supabase.from("research_notes").select("id,title").eq("project_id", id).order("title"),
      supabase.from("sources").select("id,title").eq("project_id", id).order("title"),
      supabase.from("evidence").select("id,title").eq("project_id", id).order("title"),
      supabase.from("investigation_questions").select("id,question").eq("project_id", id).order("sort_order"),
      supabase.from("collection_requirements").select("id,requirement").eq("project_id", id).order("sort_order"),
    ]);
    if (taskResult.error) return <p role="alert" className="card text-red-300">Unable to load tasks. Refresh and try again.</p>;
    if ([linksResult, noteResult, sourceResult, evidenceResult, questionResult, requirementResult].some(r => r.error)) {
      return <section className="mx-auto max-w-6xl space-y-4"><p role="alert" className="card text-amber-200">The new research task workspace is unavailable. Check project migrations and permissions. Existing tasks remain accessible below.</p><Tasks id={id} ownerId={project.owner_id} rows={(taskResult.data ?? []) as Row[]} /></section>;
    }
    const catalog: Catalog = {
      note: (noteResult.data ?? []).map(r => ({ id: r.id, label: r.title })),
      source: (sourceResult.data ?? []).map(r => ({ id: r.id, label: r.title })),
      evidence: (evidenceResult.data ?? []).map(r => ({ id: r.id, label: r.title })),
      question: (questionResult.data ?? []).map(r => ({ id: r.id, label: r.question })),
      requirement: (requirementResult.data ?? []).map(r => ({ id: r.id, label: r.requirement })),
    };
    const taskRows = ((taskResult.data ?? []) as Task[]).map(t => {
      const subtasks = stepSchema.safeParse(t.subtasks);
      return { ...t, subtasks: subtasks.success ? subtasks.data : [] };
    });
    return <TaskWorkspace projectId={id} projectName={project.name} tasks={taskRows} links={(linksResult.data ?? []) as ResearchLink[]} catalog={catalog} initialTask={sp.task} initialQuery={sp.q} initialPriority={sp.priority} initialStatus={sp.status} initialDeadline={sp.deadline}/>;
  }

  if (tab === "infrastructure") {
    const { data: clusters, error: clusterError } = await supabase
      .from("infrastructure_clusters")
      .select("*,infrastructure_cluster_members(count)")
      .eq("project_id", id)
      .order("updated_at", { ascending: false });
    if (clusterError) return <section className="mx-auto max-w-6xl"><div className="card text-red-300">Unable to load Infrastructure Analysis. Apply migration 019 and try again.</div></section>;
    const rows = (clusters ?? []).map((cluster) => ({ ...cluster, member_count: Array.isArray(cluster.infrastructure_cluster_members) ? Number(cluster.infrastructure_cluster_members[0]?.count ?? 0) : 0 }));
    return <section className="mx-auto max-w-6xl"><h1 className="text-3xl font-bold text-white">{project.name}</h1><InfrastructureWorkspace projectId={id} clusters={rows} sp={sp}/></section>;
  }

  if (tab === "graph") {
    return (
      <section className="citem-graph-bleed">
        <KnowledgeGraph projectId={id} />
      </section>
    );
  }

  if (tab === "ai") {
    const [{ data: notes }, { data: evidence }, { data: campaigns }, { data: malware }] = await Promise.all([
      supabase.from("research_notes").select("id,title").eq("project_id", id).order("updated_at", { ascending: false }).limit(25),
      supabase.from("evidence").select("id,title").eq("project_id", id).order("created_at", { ascending: false }).limit(25),
      supabase.from("campaigns").select("id,name").eq("project_id", id).order("name").limit(50),
      supabase.from("malware").select("id,name").eq("project_id", id).order("name").limit(50),
    ]);
    return (
      <section className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-white">{project.name}</h1>
        
        <div className="mt-4"><AiWorkspace projectId={id} notes={(notes ?? []).map((n) => ({ id: n.id, label: n.title }))} evidence={(evidence ?? []).map((e) => ({ id: e.id, label: e.title }))} campaigns={(campaigns ?? []).map((c) => ({ id: c.id, label: c.name }))} malware={(malware ?? []).map((m) => ({ id: m.id, label: m.name }))} /></div>
      </section>
    );
  }
  const [
    { data: notes, error: notesError },
    { data: evidence, error: evidenceError },
    { data: events, error: eventsError },
    { data: tasks, error: tasksError },
    { data: actors, error: actorsError },
    { data: campaigns, error: campaignsError },
    { data: indicators, error: indicatorsError },
    { data: malware, error: malwareError },
    { data: cves, error: cvesError },
    { data: mitre, error: mitreError },
    { data: reports, error: reportsError },
    { data: campaignThreatActors, error: campaignThreatActorsError },
    { data: threatActorMalware, error: threatActorMalwareError },
    { data: threatActorIndicators, error: threatActorIndicatorsError },
    { data: campaignMalware, error: campaignMalwareError },
    { data: campaignIndicators, error: campaignIndicatorsError },
    { data: malwareIndicators, error: malwareIndicatorsError },
    { data: cveMalware, error: cveMalwareError },
    { data: threatActorMitre, error: threatActorMitreError },
    { data: campaignMitre, error: campaignMitreError },
    { data: malwareMitre, error: malwareMitreError },
  ] = await Promise.all([
    supabase.from("research_notes").select("*").eq("project_id", id),
    supabase.from("evidence").select("*").eq("project_id", id),
    supabase.from("timeline_events").select("*,campaign_timeline_events(id,campaign_id,status,campaigns(name)),timeline_event_entities(id,indicator_id,infrastructure_cluster_id),timeline_event_support(id),timeline_event_source_annotations(id)").eq("project_id", id).order("event_date", { ascending: sp.order !== "desc" }).order("id", { ascending: true }),
    supabase.from("project_tasks").select("*").eq("project_id", id),
    supabase.from("threat_actors").select("*").eq("project_id", id),
    supabase.from("campaigns").select("*").eq("project_id", id),
    supabase.from("indicators").select("*").eq("project_id", id),
    supabase.from("malware").select("*").eq("project_id", id),
    supabase.from("cves").select("*").eq("project_id", id),
    supabase.from("mitre_techniques").select("*").eq("project_id", id),
    supabase
      .from("reports")
      .select("id,title,type,status,content,updated_at")
      .eq("project_id", id)
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true }),
    supabase.from("campaign_threat_actors").select("*").eq("project_id", id),
    supabase.from("threat_actor_malware").select("*").eq("project_id", id),
    supabase.from("threat_actor_indicators").select("*").eq("project_id", id),
    supabase.from("campaign_malware").select("*").eq("project_id", id),
    supabase.from("campaign_indicators").select("*").eq("project_id", id),
    supabase.from("malware_indicators").select("*").eq("project_id", id),
    supabase.from("cve_malware").select("*").eq("project_id", id),
    supabase
      .from("threat_actor_mitre_techniques")
      .select("*")
      .eq("project_id", id),
    supabase.from("campaign_mitre_techniques").select("*").eq("project_id", id),
    supabase.from("malware_mitre_techniques").select("*").eq("project_id", id),
  ]);

  const moduleLoadError = [
    notesError,
    evidenceError,
    eventsError,
    tasksError,
    actorsError,
    campaignsError,
    indicatorsError,
    malwareError,
    cvesError,
    mitreError,
    reportsError,
    campaignThreatActorsError,
    threatActorMalwareError,
    threatActorIndicatorsError,
    campaignMalwareError,
    campaignIndicatorsError,
    malwareIndicatorsError,
    cveMalwareError,
    threatActorMitreError,
    campaignMitreError,
    malwareMitreError,
  ].find(Boolean);
  if (moduleLoadError)
    return (
      <section className="mx-auto max-w-6xl">
        <div className="card text-red-300">
          Unable to load this project module. Please refresh and try again.
        </div>
      </section>
    );
  const actorHypothesisResult =
    tab === "actors"
      ? await supabase
          .from("attribution_hypotheses")
          .select("id,threat_actor_id")
          .eq("project_id", id)
      : { data: [] as Row[], error: null };
  if (actorHypothesisResult.error) {
    return (
      <section className="mx-auto max-w-6xl">
        <div className="card text-red-300">
          Unable to load Threat Actor analytical context. Please refresh and try again.
        </div>
      </section>
    );
  }

  const campaignReconstructionResult =
    tab === "campaigns"
      ? await supabase
          .from("campaign_reconstructions")
          .select("campaign_id,activity_status,reconstruction_status,confidence")
          .eq("project_id", id)
      : { data: [] as Row[], error: null };
  if (campaignReconstructionResult.error) {
    return (
      <section className="mx-auto max-w-6xl">
        <div className="card text-red-300">
          Unable to load Campaign reconstruction context. Please refresh and try again.
        </div>
      </section>
    );
  }

  const ctiOptions = {
    threat_actor_ids: (actors ?? []) as Row[],
    campaign_ids: (campaigns ?? []) as Row[],
    indicator_ids: (indicators ?? []) as Row[],
    malware_ids: (malware ?? []) as Row[],
    cve_ids: (cves ?? []) as Row[],
    mitre_technique_ids: (mitre ?? []) as Row[],
  };
  const rels = {
    campaignThreatActors,
    threatActorMalware,
    threatActorIndicators,
    campaignMalware,
    campaignIndicators,
    malwareIndicators,
    cveMalware,
    threatActorMitre,
    campaignMitre,
    malwareMitre,
  } as Record<string, Row[] | null>;
  const attackWorkspace = tab === "mitre" ? await loadAttackWorkspace(id) : null;
  return (
    <section
      className={
        tab === "graph"
          ? "-mx-4 -mb-4 md:-mx-[1.35rem] md:-mb-[1.35rem]"
          : "mx-auto max-w-6xl"
      }
    >
      {tab !== "graph" ? (
        <h1 className="text-3xl font-bold text-white">{project.name}</h1>
      ) : null}
      
      {tab !== "overview" && tab !== "graph" && tab !== "timeline" && tab !== "actors" && tab !== "campaigns" && tab !== "malware" && tab !== "mitre" && (
        <SearchBar
          id={id}
          tab={tab}
          sp={sp}
          actors={(actors ?? []) as Row[]}
          campaigns={(campaigns ?? []) as Row[]}
        />
      )}{" "}
      {tab === "overview" && <Overview project={project} />}{" "}
      {tab === "graph" && <KnowledgeGraph projectId={id} />}{" "}
      {tab === "notes" && (
        <Notes
          id={id}
          rows={filtered((notes ?? []) as Row[], sp, ["title", "content"]).sort(
            (a, b) =>
              sp.sort === "title"
                ? ss(a.title).localeCompare(ss(b.title))
                : ss(b.updated_at).localeCompare(ss(a.updated_at)),
          )}
        />
      )}{" "}
      {tab === "evidence" && (
        <Evidence
          id={project.id}
          rows={filtered(
            ((evidence ?? []) as Row[]).filter(
              (e) => !sp.type || ss(e.type) === sp.type,
            ),
            sp,
            ["title", "description", "source_url"],
          ).sort((a, b) =>
            sp.sort === "title"
              ? ss(a.title).localeCompare(ss(b.title))
              : ss(b.collection_date).localeCompare(ss(a.collection_date)),
          )}
        />
      )}{" "}
      {tab === "timeline" && (
        <Timeline
          id={id}
          campaigns={(campaigns ?? []) as Row[]}
          filters={sp}
          rows={filtered((events ?? []) as Row[], sp, [
            "event_name",
            "description",
          ]).filter((event) => {
            const start = validTimelineDate(sp.start_date);
            const end = validTimelineDate(sp.end_date);
            const memberships = Array.isArray(event.campaign_timeline_events) ? event.campaign_timeline_events as Row[] : [];
            return (!sp.basis || event.basis === sp.basis)
              && (!sp.activity_phase || event.activity_phase === sp.activity_phase)
              && (!sp.assessment_status || event.assessment_status === sp.assessment_status)
              && (!sp.campaign_id || memberships.some((membership) => membership.campaign_id === sp.campaign_id))
              && (!start || ss(event.event_date).slice(0, 10) >= start)
              && (!end || ss(event.event_date).slice(0, 10) <= end);
          }).sort((a, b) => (sp.order === "desc" ? -1 : 1) * ss(a.event_date).localeCompare(ss(b.event_date)))}
        />
      )}{" "}
      {tab === "actors" && (
        <ActorDirectory
          projectId={id}
          rows={filterActors((actors ?? []) as Row[], sp)}
          allRows={(actors ?? []) as Row[]}
          relations={{
            campaignThreatActors: (campaignThreatActors ?? []) as Row[],
            threatActorMalware: (threatActorMalware ?? []) as Row[],
            threatActorIndicators: (threatActorIndicators ?? []) as Row[],
            threatActorMitre: (threatActorMitre ?? []) as Row[],
            actorHypotheses: (actorHypothesisResult.data ?? []) as Row[],
          }}
          filters={sp}
        />
      )}{" "}
      {tab === "campaigns" && (
        <CampaignDirectory
          projectId={id}
          rows={filterCampaigns((campaigns ?? []) as Row[], sp, rels)}
          events={(events ?? []) as Row[]}
          reconstructions={(campaignReconstructionResult.data ?? []) as Row[]}
          relations={{
            campaignThreatActors: (campaignThreatActors ?? []) as Row[],
            campaignMalware: (campaignMalware ?? []) as Row[],
            campaignIndicators: (campaignIndicators ?? []) as Row[],
            campaignMitre: (campaignMitre ?? []) as Row[],
          }}
          filters={sp}
        />
      )}{" "}
      {tab === "indicators" && (
        <CtiList
          tab="indicators"
          id={id}
          rows={filterIndicators((indicators ?? []) as Row[], sp)}
          options={ctiOptions}
          rels={rels}
        />
      )}{" "}
      {tab === "malware" && (
        <MalwareDirectory
          projectId={id}
          rows={filterMalware((malware ?? []) as Row[], sp, rels)}
          allRows={(malware ?? []) as Row[]}
          campaigns={(campaigns ?? []) as Row[]}
          relations={{
            threatActorMalware: (threatActorMalware ?? []) as Row[],
            campaignMalware: (campaignMalware ?? []) as Row[],
            malwareIndicators: (malwareIndicators ?? []) as Row[],
            cveMalware: (cveMalware ?? []) as Row[],
            malwareMitre: (malwareMitre ?? []) as Row[],
          }}
          filters={sp}
        />
      )}{" "}
      {tab === "cves" && (
        <CtiList
          tab="cves"
          id={id}
          rows={filterCves((cves ?? []) as Row[], sp)}
          options={ctiOptions}
          rels={rels}
        />
      )}{" "}
      {tab === "mitre" && (
        <div className="space-y-5">
          <AdversaryBehaviorWorkspace projectId={id} data={attackWorkspace!}/>
          <details className="rounded border border-stone-800 p-4">
            <summary className="cursor-pointer text-sm text-amber-300">Manage analyst-authored technique details and relationships</summary>
            <div className="mt-4"><CtiList tab="mitre" id={id} rows={filterMitre((mitre ?? []) as Row[], sp)} options={ctiOptions} rels={rels}/></div>
          </details>
        </div>
      )}{" "}
      {tab === "reports" && (
        <Reports
          id={id}
          rows={filterReports((reports ?? []) as Row[], sp)}
          sp={sp}
        />
      )}
    </section>
  );
}
function SearchBar({
  id,
  tab,
  sp,
  actors,
  campaigns,
}: {
  id: string;
  tab: string;
  sp: SP;
  actors: Row[];
  campaigns: Row[];
}) {
  return (
    <form className="my-4 flex flex-wrap gap-2">
      <input type="hidden" name="tab" value={tab} />
      <input
        className="field max-w-xs"
        name="q"
        placeholder="Search"
        defaultValue={sp.q ?? ""}
      />
      <input
        className="field max-w-40"
        name="tag"
        placeholder="Tag filter"
        defaultValue={sp.tag ?? ""}
      />
      <select
        className="field max-w-40"
        name="sort"
        defaultValue={sp.sort ?? ""}
      >
        <option value="">Default sort</option>
        <option value="title">Title</option>
        <option value="created">Newest</option>
        <option value="id">ID tie-break</option>
      </select>
      {tab === "evidence" && (
        <select className="field max-w-40" name="type">
          <option value="">All types</option>
          {evidenceTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      )}
      {tab === "actors" && (
        <>
          <input
            className="field max-w-40"
            name="country"
            defaultValue={sp.country ?? ""}
            placeholder="Country"
          />
          <input
            className="field max-w-40"
            name="motivation"
            defaultValue={sp.motivation ?? ""}
            placeholder="Motivation"
          />
        </>
      )}
      {tab === "campaigns" && (
        <>
          <select
            className="field max-w-40"
            name="active"
            defaultValue={sp.active ?? ""}
          >
            <option value="">Any active state</option>
            <option value="true">Active/no end</option>
          </select>
          <input
            className="field max-w-40"
            name="start"
            defaultValue={sp.start ?? ""}
            type="date"
            aria-label="Start after"
          />
          <input
            className="field max-w-40"
            name="end"
            defaultValue={sp.end ?? ""}
            type="date"
            aria-label="End before"
          />
          <select
            className="field max-w-48"
            name="actor"
            defaultValue={sp.actor ?? ""}
          >
            <option value="">Any actor</option>
            {actors.map((a) => (
              <option key={ss(a.id)} value={ss(a.id)}>
                {ss(a.name)}
              </option>
            ))}
          </select>
        </>
      )}
      {tab === "indicators" && (
        <>
          <select
            className="field max-w-40"
            name="type"
            defaultValue={sp.type ?? ""}
          >
            <option value="">All types</option>
            {["IP", "CIDR", "DOMAIN", "URL", "HASH", "EMAIL", "FILE", "REGISTRY"].map(
              (t) => (
                <option key={t}>{t}</option>
              ),
            )}
          </select>
          <select
            className="field max-w-40"
            name="confidence"
            defaultValue={sp.confidence ?? ""}
          >
            <option value="">Any confidence</option>
            {["LOW", "MEDIUM", "HIGH"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <input
            className="field max-w-40"
            name="first"
            defaultValue={sp.first ?? ""}
            type="date"
            aria-label="First seen after"
          />
          <input
            className="field max-w-40"
            name="last"
            defaultValue={sp.last ?? ""}
            type="date"
            aria-label="Last seen before"
          />
        </>
      )}
      {tab === "malware" && (
        <>
          <input
            className="field max-w-40"
            name="family"
            defaultValue={sp.family ?? ""}
            placeholder="Family"
          />
          <select
            className="field max-w-48"
            name="actor"
            defaultValue={sp.actor ?? ""}
          >
            <option value="">Any actor</option>
            {actors.map((a) => (
              <option key={ss(a.id)} value={ss(a.id)}>
                {ss(a.name)}
              </option>
            ))}
          </select>
          <select
            className="field max-w-48"
            name="campaign"
            defaultValue={sp.campaign ?? ""}
          >
            <option value="">Any campaign</option>
            {campaigns.map((c) => (
              <option key={ss(c.id)} value={ss(c.id)}>
                {ss(c.name)}
              </option>
            ))}
          </select>
        </>
      )}
      {tab === "cves" && (
        <>
          <select
            className="field max-w-40"
            name="severity"
            defaultValue={sp.severity ?? ""}
          >
            <option value="">Any severity</option>
            {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            className="field max-w-40"
            name="exploit_status"
            defaultValue={sp.exploit_status ?? ""}
          >
            <option value="">Any exploit status</option>
            {["NONE", "POC", "WEAPONIZED", "ACTIVE_EXPLOITATION"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </>
      )}
      {tab === "mitre" && (
        <>
          <input
            className="field max-w-40"
            name="tactic"
            defaultValue={sp.tactic ?? ""}
            placeholder="Tactic"
          />
          <input
            className="field max-w-40"
            name="type"
            defaultValue={sp.type ?? ""}
            placeholder="Technique ID"
          />
        </>
      )}
      {tab === "reports" && (
        <>
          <select
            className="field max-w-40"
            name="type"
            defaultValue={sp.type ?? ""}
          >
            <option value="">All report types</option>
            {reportTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            className="field max-w-40"
            name="status"
            defaultValue={sp.status ?? ""}
          >
            <option value="">All statuses</option>
            {reportStatuses.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </>
      )}
      {tab === "tasks" && (
        <>
          <select className="field max-w-40" name="status">
            <option value="">All statuses</option>
            {taskStatuses.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select className="field max-w-40" name="priority">
            <option value="">All priorities</option>
            {taskPriorities.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select className="field max-w-40" name="deadline">
            <option value="">Any deadline</option>
            <option value="set">Has deadline</option>
          </select>
        </>
      )}
      <button className="rounded-lg border border-slate-700 px-3">Apply</button>
      <Link
        className="px-3 py-2 text-sm text-slate-400"
        href={`/projects/${id}?tab=${tab}`}
      >
        Clear
      </Link>
    </form>
  );
}
function Overview({ project }: { project: Project }) {
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card">
        <h2 className="mb-4 font-semibold text-white">Edit project</h2>
        <ProjectForm
          action={updateProject.bind(null, project.id)}
          project={project}
        />
      </div>
      <LinkedOsint projectId={project.id} />
      <div className="card">
        <h2 className="font-semibold text-red-200">Delete project</h2>
        <p className="mt-2 text-sm text-slate-400">
          Type the project name to confirm: {project.name}
        </p>
        <form
          action={deleteProject.bind(null, project.id, project.name)}
          className="mt-4 space-y-3"
        >
          <input className="field" name="confirm" />
          <button className="rounded-lg bg-red-500 px-4 py-2 font-semibold text-white">
            Delete
          </button>
        </form>
      </div>
    </div>
  );
}
function Notes({ id, rows }: { id: string; rows: Row[] }) {
  return (
    <div className="grid gap-4">
      <div className="card">
        <h2 className="mb-3 font-semibold text-white">New research note</h2>
        <NoteCreate projectId={id} />
      </div>
      {rows.length ? (
        rows.map((n) => (
          <article className="card" key={ss(n.id)}>
            <h3 className="font-semibold text-white">{ss(n.title)}</h3>
            <p className="whitespace-pre-wrap text-sm text-slate-300">
              {ss(n.content)}
            </p>
            <p className="text-xs text-slate-500">
              {tagText(n.tags)} · updated{" "}
              {new Date(ss(n.updated_at)).toLocaleString()}
            </p>
            <NoteEdit projectId={id} note={n} />
            <DeleteNote projectId={id} id={ss(n.id)} />
          </article>
        ))
      ) : (
        <p className="card text-slate-400">
          No research notes match this view.
        </p>
      )}
    </div>
  );
}
function Evidence({ id, rows }: { id: string; rows: Row[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <EvidenceUpload projectId={id} />
      <div className="card">
        <h2 className="mb-3 font-semibold text-white">New URL evidence</h2>
        <EvidenceUrlCreate projectId={id} />
      </div>
      <div className="lg:col-span-2 grid gap-4">
        {rows.length ? (
          rows.map((e) => (
            <article
              id={`evidence-${ss(e.id)}`}
              className="card"
              key={ss(e.id)}
            >
              <h3 className="font-semibold text-white">
                {ss(e.title)}{" "}
                <span className="text-xs text-cyan-200">{ss(e.type)}</span>
              </h3>
              <p className="text-sm text-slate-300">{ss(e.description)}</p>
              <p className="text-xs text-slate-500">
                {ss(e.original_file_name || e.source_url)} · {ss(e.mime_type)} ·{" "}
                {ss(e.file_size)} bytes · {tagText(e.tags)}
              </p>
              <SendToAnalysis projectId={id} type="EVIDENCE" recordId={ss(e.id)}/>
              <EvidenceDownload projectId={id} id={ss(e.id)} />
              <EvidenceEdit projectId={id} evidence={e} />
              <DeleteEvidence projectId={id} id={ss(e.id)} />
            </article>
          ))
        ) : (
          <p className="card text-slate-400">No evidence matches this view.</p>
        )}
      </div>
    </div>
  );
}
function Timeline({ id, rows, campaigns, filters }: { id: string; rows: Row[]; campaigns: Row[]; filters: SP }) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="citem-label">Temporal reconstruction</p>
          <h2 className="mt-1 text-xl font-semibold text-stone-100">Timeline</h2>
          <p className="mt-1 max-w-2xl text-sm text-stone-500">
            Record what happened and when. Campaign, technical and source relationships stay available without crowding the event log.
          </p>
        </div>
        <TimelineEventModal projectId={id} />
      </div>

      <form className="card grid gap-2 lg:grid-cols-[minmax(220px,1.3fr)_minmax(180px,1fr)_150px_150px_auto]">
        <input type="hidden" name="tab" value="timeline"/>
        <input
          className="field"
          aria-label="Search Timeline"
          name="q"
          defaultValue={filters.q ?? ""}
          placeholder="Search events…"
        />
        <select className="field" aria-label="Campaign" name="campaign_id" defaultValue={filters.campaign_id ?? ""}>
          <option value="">All Campaigns</option>
          {campaigns.map((campaign)=><option key={ss(campaign.id)} value={ss(campaign.id)}>{ss(campaign.name)}</option>)}
        </select>
        <input className="field" aria-label="Timeline start date" name="start_date" type="date" defaultValue={validTimelineDate(filters.start_date) ?? ""}/>
        <input className="field" aria-label="Timeline end date" name="end_date" type="date" defaultValue={validTimelineDate(filters.end_date) ?? ""}/>
        <div className="flex gap-2">
          <select className="field" aria-label="Chronological direction" name="order" defaultValue={filters.order ?? "asc"}>
            <option value="asc">Oldest first</option>
            <option value="desc">Newest first</option>
          </select>
          <button className="citem-button px-4" type="submit">Apply</button>
        </div>

        <details className="lg:col-span-5 rounded border border-stone-800 bg-black/10 p-3">
          <summary className="cursor-pointer text-sm text-amber-300">Advanced filters</summary>
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            <select className="field" aria-label="Event basis" name="basis" defaultValue={filters.basis ?? ""}>
              <option value="">All bases</option>
              <option value="OBSERVED">Observed</option>
              <option value="INFERRED">Inferred</option>
            </select>
            <select className="field" aria-label="Activity phase" name="activity_phase" defaultValue={filters.activity_phase ?? ""}>
              <option value="">All phases</option>
              {["UNKNOWN","INFRASTRUCTURE_PREPARATION","TARGETING","DELIVERY","INITIAL_ACCESS","EXECUTION","PERSISTENCE","COMMAND_AND_CONTROL","COLLECTION","EXFILTRATION","IMPACT","INFRASTRUCTURE_CHANGE","OTHER"].map((x)=><option key={x} value={x}>{timelinePhaseLabel(x)}</option>)}
            </select>
            <select className="field" aria-label="Assessment status" name="assessment_status" defaultValue={filters.assessment_status ?? ""}>
              <option value="">All assessment states</option>
              {["RECORDED","ASSESSED","DISPUTED","RETRACTED"].map((x)=><option key={x} value={x}>{timelinePhaseLabel(x)}</option>)}
            </select>
          </div>
        </details>
      </form>

      <ol className="relative ml-2 border-l border-amber-900/40 pl-6">
        {rows.length ? (
          rows.map((event) => {
            const memberships = Array.isArray(event.campaign_timeline_events) ? event.campaign_timeline_events as Row[] : [];
            const entityCount = Array.isArray(event.timeline_event_entities) ? event.timeline_event_entities.length : 0;
            const supportCount = (Array.isArray(event.timeline_event_support) ? event.timeline_event_support.length : 0)
              + (Array.isArray(event.timeline_event_source_annotations) ? event.timeline_event_source_annotations.length : 0);
            return (
              <li className="relative mb-4" key={ss(event.id)}>
                <span className="absolute -left-[1.92rem] top-5 h-2.5 w-2.5 rounded-full border border-amber-500/70 bg-[#111619] shadow-[0_0_0_4px_rgba(185,130,47,0.06)]" />
                <article className="card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <time className="font-mono text-xs uppercase tracking-[0.12em] text-amber-300">
                        {timelineTimeLabel(event)}
                      </time>
                      <h3 className="mt-1 text-base font-semibold text-stone-100">
                        <Link className="hover:text-amber-200" href={`/projects/${id}/timeline/${ss(event.id)}`}>
                          {ss(event.event_name)}
                        </Link>
                      </h3>
                    </div>
                    <Link className="text-xs text-stone-500 hover:text-amber-300" href={`/projects/${id}/timeline/${ss(event.id)}`}>
                      Open event →
                    </Link>
                  </div>

                  {event.description ? (
                    <p className="mt-2 max-h-16 overflow-hidden whitespace-pre-wrap text-sm leading-6 text-stone-400">
                      {ss(event.description)}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {event.activity_phase && event.activity_phase !== "UNKNOWN" ? (
                      <span className="citem-badge" data-tone="attention">{timelinePhaseLabel(event.activity_phase)}</span>
                    ) : null}
                    {event.basis === "INFERRED" ? <span className="citem-badge">Inferred</span> : null}
                    {memberships.slice(0, 3).map((membership) => (
                      <span className="citem-badge" key={ss(membership.id)}>
                        {ss((membership.campaigns as Row)?.name) || "Campaign"} · {timelinePhaseLabel(membership.status)}
                      </span>
                    ))}
                  </div>

                  <p className="mt-3 text-[11px] text-stone-600">
                    {supportCount} source link{supportCount === 1 ? "" : "s"} · {entityCount} technical link{entityCount === 1 ? "" : "s"}
                  </p>
                </article>
              </li>
            );
          })
        ) : (
          <li className="card text-stone-500">No Timeline events match this view.</li>
        )}
      </ol>
    </div>
  );
}
function Tasks({
  id,
  rows,
  ownerId,
}: {
  id: string;
  rows: Row[];
  ownerId: string;
}) {
  return (
    <div className="grid gap-4">
      <div className="card">
        <h2 className="mb-3 font-semibold text-white">New task</h2>
        <TaskCreate projectId={id} ownerId={ownerId} />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {taskStatuses.map((status) => (
          <section className="card" key={status}>
            <h2 className="font-semibold text-white">
              {status.replace("_", " ")}
            </h2>
            {rows
              .filter((t) => ss(t.status) === status)
              .map((t) => (
                <article
                  className="mt-3 rounded border border-slate-800 p-3"
                  key={ss(t.id)}
                >
                  <h3>{ss(t.task_name)}</h3>
                  <p className="text-sm text-slate-400">{ss(t.description)}</p>
                  <p className="text-xs text-slate-500">
                    {ss(t.priority)}
                    {ss(t.deadline) &&
                      ` · due ${new Date(ss(t.deadline)).toLocaleDateString()}`}
                    {ss(t.deadline) &&
                    new Date(ss(t.deadline)) < new Date() &&
                    ss(t.status) !== "COMPLETED"
                      ? " · OVERDUE"
                      : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {taskStatuses
                      .filter((x) => x !== ss(t.status))
                      .map((x) => (
                        <TaskMove
                          key={x}
                          projectId={id}
                          id={ss(t.id)}
                          status={x}
                        />
                      ))}
                  </div>
                  <TaskEdit projectId={id} task={t} ownerId={ownerId} />
                  <DeleteTask projectId={id} id={ss(t.id)} />
                </article>
              ))}
          </section>
        ))}
      </div>
    </div>
  );
}

function CtiList({
  tab,
  id,
  rows,
  options,
  rels,
}: {
  tab: "actors" | "campaigns" | "indicators" | "malware" | "cves" | "mitre";
  id: string;
  rows: Row[];
  options: Record<string, Row[]>;
  rels: Record<string, Row[] | null>;
}) {
  return (
    <div className="grid gap-4">
      <div className="card">
        <CtiForm tab={tab} projectId={id} options={options} />
      </div>
      {rows.length ? (
        rows.map((r) => (
          <article className="card" id={ss(r.id)} key={ss(r.id)}>
            <h3 className="font-semibold text-white">
              <Link
                className="hover:text-cyan-200"
                href={ctiDetailPath(id, tab, ss(r.id))}
              >
                {ss(r.name || r.value || r.cve_id || r.technique_id)}
              </Link>{" "}
              <span className="text-xs text-cyan-200">
                {ss(r.type || r.severity || r.tactic || r.family)}
              </span>
            </h3>
            <p className="whitespace-pre-wrap text-sm text-slate-300">
              {ss(r.description || r.behavior || r.known_ttps)}
            </p>
            <p className="text-xs text-slate-500">
              Updated{" "}
              {ss(r.updated_at)
                ? new Date(ss(r.updated_at)).toLocaleString()
                : ""}
            </p>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-cyan-200">
                Edit details and relationships
              </summary>
              <CtiForm
                tab={tab}
                projectId={id}
                row={r}
                options={options}
                selected={selectedFor(tab, ss(r.id), rels)}
              />
              <CtiDelete tab={tab} projectId={id} row={r} />
            </details>
          </article>
        ))
      ) : (
        <p className="card text-slate-400">No CTI records match this view.</p>
      )}
    </div>
  );
}

function selectedFor(
  tab: string,
  id: string,
  rels: Record<string, Row[] | null>,
): Record<string, string[]> {
  const pick = (rows: Row[] | null | undefined, self: string, other: string) =>
    (rows ?? []).filter((r) => ss(r[self]) === id).map((r) => ss(r[other]));
  const empty = {
    threat_actor_ids: [],
    campaign_ids: [],
    indicator_ids: [],
    malware_ids: [],
    cve_ids: [],
    mitre_technique_ids: [],
  };
  if (tab === "actors")
    return {
      ...empty,
      malware_ids: pick(
        rels.threatActorMalware,
        "threat_actor_id",
        "malware_id",
      ),
      indicator_ids: pick(
        rels.threatActorIndicators,
        "threat_actor_id",
        "indicator_id",
      ),
      mitre_technique_ids: pick(
        rels.threatActorMitre,
        "threat_actor_id",
        "mitre_technique_id",
      ),
    };
  if (tab === "campaigns")
    return {
      ...empty,
      threat_actor_ids: pick(
        rels.campaignThreatActors,
        "campaign_id",
        "threat_actor_id",
      ),
      malware_ids: pick(rels.campaignMalware, "campaign_id", "malware_id"),
      indicator_ids: pick(
        rels.campaignIndicators,
        "campaign_id",
        "indicator_id",
      ),
      mitre_technique_ids: pick(
        rels.campaignMitre,
        "campaign_id",
        "mitre_technique_id",
      ),
    };
  if (tab === "indicators")
    return {
      ...empty,
      threat_actor_ids: pick(
        rels.threatActorIndicators,
        "indicator_id",
        "threat_actor_id",
      ),
      campaign_ids: pick(
        rels.campaignIndicators,
        "indicator_id",
        "campaign_id",
      ),
      malware_ids: pick(rels.malwareIndicators, "indicator_id", "malware_id"),
    };
  if (tab === "malware")
    return {
      ...empty,
      threat_actor_ids: pick(
        rels.threatActorMalware,
        "malware_id",
        "threat_actor_id",
      ),
      campaign_ids: pick(rels.campaignMalware, "malware_id", "campaign_id"),
      indicator_ids: pick(rels.malwareIndicators, "malware_id", "indicator_id"),
      cve_ids: pick(rels.cveMalware, "malware_id", "cve_id"),
      mitre_technique_ids: pick(
        rels.malwareMitre,
        "malware_id",
        "mitre_technique_id",
      ),
    };
  if (tab === "cves")
    return {
      ...empty,
      malware_ids: pick(rels.cveMalware, "cve_id", "malware_id"),
    };
  return {
    ...empty,
    threat_actor_ids: pick(
      rels.threatActorMitre,
      "mitre_technique_id",
      "threat_actor_id",
    ),
    campaign_ids: pick(rels.campaignMitre, "mitre_technique_id", "campaign_id"),
    malware_ids: pick(rels.malwareMitre, "mitre_technique_id", "malware_id"),
  };
}

function filterReports(rows: Row[], sp: SP) {
  const q = sp.q?.toLowerCase();
  let out = rows.filter(
    (r) =>
      (!sp.type || ss(r.type) === sp.type) &&
      (!sp.status || ss(r.status) === sp.status),
  );
  if (q)
    out = out.filter(
      (r) =>
        ss(r.title).toLowerCase().includes(q) ||
        JSON.stringify(r.content ?? {})
          .toLowerCase()
          .includes(q),
    );
  return out.sort((a, b) => {
    const primary =
      sp.sort === "title"
        ? ss(a.title).localeCompare(ss(b.title))
        : ss(b.updated_at).localeCompare(ss(a.updated_at));
    return primary || ss(a.id).localeCompare(ss(b.id));
  });
}
function Reports({ id, rows, sp }: { id: string; rows: Row[]; sp: SP }) {
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[360px_1fr]">
      <div className="card">
        <h2 className="font-semibold text-white">New report</h2>
        <ReportCreate projectId={id} />
      </div>
      <div className="space-y-3">
        {sp.deleted === "report" && (
          <p
            className="rounded border border-emerald-900 bg-emerald-950/50 p-3 text-sm text-emerald-200"
            role="status"
          >
            Report deleted. Cleaned up {Number(sp.relationships || 0)} manual
            Report graph relationships.
          </p>
        )}
        {rows.map((r) => (
          <Link
            key={ss(r.id)}
            href={`/projects/${id}/reports/${ss(r.id)}`}
            className="block rounded border border-slate-800 p-4 hover:border-cyan-400"
          >
            <h3 className="font-semibold text-white">{ss(r.title)}</h3>
            <p className="text-sm text-slate-400">
              {ss(r.type)} · {ss(r.status)} · Updated{" "}
              {new Date(ss(r.updated_at)).toLocaleString()}
            </p>
          </Link>
        ))}
        {rows.length === 0 && (
          <p className="text-slate-400">No reports match this view.</p>
        )}
      </div>
    </div>
  );
}
