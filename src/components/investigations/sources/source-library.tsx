"use client";

import Link from "next/link";
import {SourceFolders} from "./source-folders";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  cancelCollectionFileSource,
  createCollectionUrlSource,
  finalizeCollectionFileSource,
  prepareCollectionFileSource,
  type SourceCollectionActionState,
} from "@/app/projects/[id]/source-collection-actions";
import { createClient } from "@/lib/supabase/browser";
import { sourceTypes } from "@/lib/sources/schema";
import { setSourceReviewStatus } from "@/app/projects/[id]/fusion/actions";

type Row = Record<string, unknown>;
const s = (value: unknown) => String(value ?? "");
const initial: SourceCollectionActionState = {};

type WebPrefill={url:string;title:string;publisher:string;rationale:string};
type Props = {
  webPrefill?: WebPrefill | null;
  projectId: string;
  sources: Row[];
  gaps: Row[];
  requirements: Row[];
  sourceGapLinks: Row[];
  sourceRequirementLinks: Row[];
  assetCounts: Record<string, number>;
  noteCounts: Record<string, number>;
  annotationCounts: Record<string, number>;
  unprocessedAnnotationCounts: Record<string, number>;
};

function ContextChoices({
  gaps,
  requirements,
}: {
  gaps: Row[];
  requirements: Row[];
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <fieldset className="rounded border border-stone-800 p-3">
        <legend className="px-1 text-xs text-stone-500">Information Gap bağlantıları</legend>
        <div className="max-h-36 space-y-2 overflow-auto">
          {gaps.map((gap) => (
            <label className="flex items-start gap-2 text-sm text-stone-400" key={s(gap.id)}>
              <input type="checkbox" name="gap_ids" value={s(gap.id)} />
              <span>{s(gap.description)}</span>
            </label>
          ))}
          {!gaps.length ? <p className="text-xs text-stone-600">Gap yok.</p> : null}
        </div>
      </fieldset>
      <fieldset className="rounded border border-stone-800 p-3">
        <legend className="px-1 text-xs text-stone-500">Collection Requirement bağlantıları</legend>
        <div className="max-h-36 space-y-2 overflow-auto">
          {requirements.map((requirement) => (
            <label className="flex items-start gap-2 text-sm text-stone-400" key={s(requirement.id)}>
              <input type="checkbox" name="requirement_ids" value={s(requirement.id)} />
              <span>{s(requirement.requirement)}</span>
            </label>
          ))}
          {!requirements.length ? (
            <p className="text-xs text-stone-600">Collection Requirement yok.</p>
          ) : null}
        </div>
      </fieldset>
    </div>
  );
}

function SourceMetadataFields({prefill}:{prefill?:WebPrefill|null}={}) {
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm text-stone-300 md:col-span-2">
          Başlık
          <input className="field mt-1" name="title" required maxLength={240}
            defaultValue={prefill?.title??""}/>
        </label>
        <label className="text-sm text-stone-300">
          Kaynak türü
          <select className="field mt-1" name="source_type" defaultValue="OTHER">
            {sourceTypes.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-stone-300">
          Yayıncı / kurum
          <input className="field mt-1" name="publisher" maxLength={240}
            defaultValue={prefill?.publisher??""}/>
        </label>
        <label className="text-sm text-stone-300">
          Yayın tarihi
          <input className="field mt-1" name="published_at" type="datetime-local" />
        </label>
        <label className="text-sm text-stone-300 md:col-span-2">
          Neden topluyorum?
          <textarea
            className="field mt-1 min-h-24"
            name="collection_rationale"
            required
            maxLength={4000}
            defaultValue={prefill?.rationale??""}
            placeholder="Bu materyalin hangi intelligence question, information gap veya collection requirement için gerekli olduğunu açıklayın."
          />
        </label>
        <label className="text-sm text-stone-300 md:col-span-2">
          Kısa açıklama
          <textarea className="field mt-1 min-h-20" name="description" maxLength={10000} />
        </label>
      </div>
    </>
  );
}

function UrlSourceForm({
  projectId,
  gaps,
  requirements,
  prefill,
}: {
  projectId: string;
  gaps: Row[];
  requirements: Row[];
  prefill?:WebPrefill|null;
}) {
  const [state, action, pending] = useActionState(
    createCollectionUrlSource.bind(null, projectId),
    initial,
  );
  return (
    <form action={action} className="space-y-4">
      <SourceMetadataFields prefill={prefill}/>
      <label className="block text-sm text-stone-300">
        URL
        <input
          className="field mt-1"
          name="url"
          type="url"
          required
          maxLength={2048}
          placeholder="https://..."
          defaultValue={prefill?.url??""}
        />
      </label>
      <ContextChoices gaps={gaps} requirements={requirements} />
      <button className="citem-button" disabled={pending}>
        {pending ? "Kaydediliyor…" : "URL kaynağını ekle"}
      </button>
      {state.error ? <p className="text-sm text-red-300">{state.error}</p> : null}
      {state.success ? <p className="text-sm text-emerald-300">{state.success}</p> : null}
    </form>
  );
}

async function sha256(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

function formValues(form: HTMLFormElement) {
  const data = new FormData(form);
  return {
    title: data.get("title"),
    source_type: data.get("source_type"),
    publisher: data.get("publisher"),
    published_at: data.get("published_at"),
    url: data.get("url"),
    collection_rationale: data.get("collection_rationale"),
    description: data.get("description"),
    gap_ids: data.getAll("gap_ids").map(String),
    requirement_ids: data.getAll("requirement_ids").map(String),
  };
}

function FileSourceForm({
  projectId,
  gaps,
  requirements,
}: {
  projectId: string;
  gaps: Row[];
  requirements: Row[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<SourceCollectionActionState>({});
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState(0);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setProgress(0);
    setStatus({});
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setPending(false);
      setStatus({ error: "Bir dosya seçin." });
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setPending(false);
      setStatus({ error: "Kaynak dosyası 50 MB sınırını aşıyor." });
      return;
    }

    let hash: string;
    try {
      setProgress(10);
      hash = await sha256(file);
    } catch {
      setPending(false);
      setStatus({ error: "Dosya SHA-256 değeri hesaplanamadı." });
      return;
    }

    const prepared = await prepareCollectionFileSource(projectId, {
      ...formValues(form),
      file_name: file.name,
      mime_type: file.type,
      file_size: file.size,
      sha256: hash,
    });
    if (!prepared.path || !prepared.token || !prepared.sourceId || !prepared.assetId) {
      setPending(false);
      setStatus({ error: prepared.error ?? "Dosya upload hazırlığı başarısız." });
      return;
    }

    setProgress(35);
    const upload = await createClient()
      .storage.from("source-assets")
      .uploadToSignedUrl(prepared.path, prepared.token, file);

    if (upload.error) {
      await cancelCollectionFileSource(projectId, {
        source_id: prepared.sourceId,
        asset_id: prepared.assetId,
        storage_path: prepared.path,
      });
      setPending(false);
      setProgress(0);
      setStatus({ error: `Dosya yüklenemedi: ${upload.error.message}` });
      return;
    }

    setProgress(85);
    const final = await finalizeCollectionFileSource(projectId, {
      source_id: prepared.sourceId,
      asset_id: prepared.assetId,
      storage_path: prepared.path,
      sha256: hash,
      file_size: file.size,
      mime_type: file.type,
    });
    setPending(false);
    if (final.error) {
      await cancelCollectionFileSource(projectId, {
        source_id: prepared.sourceId,
        asset_id: prepared.assetId,
        storage_path: prepared.path,
      });
      setProgress(0);
      setStatus({ error: final.error });
      return;
    }
    setProgress(100);
    setStatus(final);
    // Index the completed original in a separate authenticated request; parsing
    // issues never invalidate an already successful source upload.
    if(file.type==="application/pdf"||/\.pdf$/i.test(file.name)){
      try{
        setStatus({...final,success:"PDF saved. Building searchable investigation index…"});
        const response=await fetch("/api/projects/"+projectId+"/ai/processing/index",{
          method:"POST",headers:{"content-type":"application/json"},
          body:JSON.stringify({sourceId:prepared.sourceId,assetId:prepared.assetId}),
        });
        const payload=await response.json() as {
          indexed?:{chunks:number}[];errors?:{reason:string}[];
        };
        const reason=payload.errors?.[0]?.reason;
        const message=response.ok&&payload.indexed?.some(item=>item.chunks>0)
          ?"PDF saved and indexed for investigation memory."
          :reason==="index_quality_review_required"
            ?"PDF saved. Extraction quality requires analyst review; source text is not trusted for RAG."
          :reason==="index_database_unavailable"
            ?"PDF saved. Index schema/runtime unavailable; migration 068 must be verified."
            :"PDF saved. Index is unavailable; it may be retried from Analyst Chat.";
        setStatus({...final,success:message});
      }catch{setStatus({...final,success:"PDF saved. Text indexing will retry in Analyst Chat."});}
    }
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <SourceMetadataFields />
      <label className="block text-sm text-stone-300">
        Orijinal Kaynak URL'si
        <input className="field mt-1" name="url" type="url" maxLength={2048} placeholder="https://... (isteğe bağlı)" />
        <span className="mt-1 block text-xs text-stone-600">
          Dosyayı internetten indirdiyseniz yayımlandığı özgün adresi provenance için saklayın.
        </span>
      </label>
      <label className="block text-sm text-stone-300">
        Dosya
        <input className="field mt-1" name="file" type="file" required />
        <span className="mt-1 block text-xs text-stone-600">
          CİTEM dosyayı private Storage'da tutar. PDF, görsel ve metin dosyaları
          CİTEM içinde görüntülenebilir; diğer dosyalar güvenli biçimde saklanır ancak
          inline preview açılmaz. Maksimum 50 MB.
        </span>
      </label>
      <ContextChoices gaps={gaps} requirements={requirements} />
      {pending ? (
        <progress className="w-full" max={100} value={progress}>
          {progress}%
        </progress>
      ) : null}
      <button className="citem-button" disabled={pending}>
        {pending ? "Toplanıyor…" : "Dosya kaynağını ekle"}
      </button>
      {status.error ? <p className="text-sm text-red-300">{status.error}</p> : null}
      {status.success ? <p className="text-sm text-emerald-300">{status.success}</p> : null}
    </form>
  );
}

export function SourceLibrary({
  webPrefill,
  projectId,
  sources,
  gaps,
  requirements,
  sourceGapLinks,
  sourceRequirementLinks,
  assetCounts,
  noteCounts,
  annotationCounts,
  unprocessedAnnotationCounts,
}: Props) {
  const [mode, setMode] = useState<"url" | "file">(webPrefill?"url":"file");
  const [query, setQuery] = useState("");
  const [category,setCategory]=useState("All sources");
  const [advanced,setAdvanced]=useState(false);
  const [publisher,setPublisher]=useState("");
  const [review,setReview]=useState("");
  const [from,setFrom]=useState("");
  const [to,setTo]=useState("");
  const [selected,setSelected]=useState("");
  const [checked,setChecked]=useState<string[]>([]);
  const [dragIds,setDragIds]=useState<string[]>([]);
  const [folder,setFolder]=useState("all");
  const [memberships,setMemberships]=useState<{folder_id:string;source_id:string}[]>([]);
  const [adding,setAdding]=useState(Boolean(webPrefill));
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=dialog.current;if(!el)return;if(adding&&!el.open)el.showModal();else if(!adding&&el.open)el.close();},[adding]);
  const kind=(source:Row)=>assetCounts[String(source.id)]>0?"Documents":/^https?:\/\/[^\s]+$/i.test(String(source.url??"").trim())?"References":"Inbox";
  const categories=["All sources","Documents","References","Inbox"];
  const scopedSources=sources.filter(row=>folder==="all"||(folder==="uncategorized"?!memberships.some(m=>m.source_id===s(row.id)):memberships.some(m=>m.source_id===s(row.id)&&m.folder_id===folder)));
  const publishers=[...new Set(scopedSources.map(row=>String(row.publisher??"")).filter(Boolean))].sort();

  const [linkFilter, setLinkFilter] = useState<"all" | "linked" | "unlinked">("all");

  const gapIdsBySource = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const link of sourceGapLinks) {
      const id = s(link.source_id);
      map.set(id, [...(map.get(id) ?? []), s(link.gap_id)]);
    }
    return map;
  }, [sourceGapLinks]);
  const requirementIdsBySource = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const link of sourceRequirementLinks) {
      const id = s(link.source_id);
      map.set(id, [...(map.get(id) ?? []), s(link.requirement_id)]);
    }
    return map;
  }, [sourceRequirementLinks]);

  const visible = scopedSources.filter((source) => {
    const id = s(source.id);
    if(category!=="All sources"&&kind(source)!==category)return false;
    if(publisher&&s(source.publisher)!==publisher)return false;
    if(review&&(s(source.review_status)||"NOT_REVIEWED")!==review)return false;
    const date=s(source.published_at).slice(0,10);
    if((from&&(!date||date<from))||(to&&(!date||date>to)))return false;
    const linked =
      (gapIdsBySource.get(id)?.length ?? 0) + (requirementIdsBySource.get(id)?.length ?? 0) > 0;
    if (linkFilter === "linked" && !linked) return false;
    if (linkFilter === "unlinked" && linked) return false;
    const haystack = [source.title, source.publisher, source.collection_rationale, source.url]
      .map(s)
      .join(" ")
      .toLowerCase();
    return !query || haystack.includes(query.toLowerCase());
  });

  const visibleIds=visible.map(row=>String(row.id));
  const selectedIds=checked.filter(id=>visibleIds.includes(id));
  const active=visible.find(row=>s(row.id)===selected);
  const reset=()=>{setQuery("");setCategory("All sources");setPublisher("");setReview("");setFrom("");setTo("");setLinkFilter("all");};
  return <div className="space-y-4">
    <section className="rounded-lg border border-stone-800 bg-[#14191d] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="citem-label">Collection & Validation</p><h2 className="text-xl font-semibold text-stone-100">Source Library</h2></div><button type="button" className="citem-button" onClick={()=>setAdding(true)}>+ Add source</button></div>
      <input aria-label="Search sources" className="field mt-4" value={query} onChange={e=>setQuery(e.target.value)} placeholder={folder==="all"?"Search all sources…":"Search current folder…"}/>
      <div className="mt-3 flex flex-wrap gap-1">{categories.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>setCategory(c)} className={`rounded px-3 py-1.5 text-sm ${category===c?"bg-amber-900/30 text-amber-200":"text-stone-400 hover:bg-stone-800"}`}>{c} <span className="ml-1 text-xs opacity-70">{c==="All sources"?scopedSources.length:scopedSources.filter(row=>kind(row)===c).length}</span></button>)}</div>
      <button type="button" aria-expanded={advanced} aria-controls="source-advanced-filters" onClick={()=>setAdvanced(v=>!v)} className="mt-3 flex items-center gap-2 text-xs text-stone-400 hover:text-amber-200"><svg viewBox="0 0 16 16" width="12" height="12" className={advanced?"rotate-90":""} aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>Advanced filters</button>
      {advanced&&<div id="source-advanced-filters" className="mt-3 grid gap-3 border-t border-stone-800 pt-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs text-stone-400">Publisher<select className="field mt-1" value={publisher} onChange={e=>setPublisher(e.target.value)}><option value="">All publishers</option>{publishers.map(p=><option key={p}>{p}</option>)}</select></label>
        <label className="text-xs text-stone-400">Review status<select className="field mt-1" value={review} onChange={e=>setReview(e.target.value)}><option value="">Any status</option>{["NOT_REVIEWED","IN_PROGRESS","NEEDS_REVIEW","REVIEWED"].map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="text-xs text-stone-400">Collection context<select className="field mt-1" value={linkFilter} onChange={e=>setLinkFilter(e.target.value as typeof linkFilter)}><option value="all">All</option><option value="linked">Linked</option><option value="unlinked">Unlinked</option></select></label>
        <label className="text-xs text-stone-400">Published from<input type="date" className="field mt-1" value={from} onChange={e=>setFrom(e.target.value)}/></label>
        <label className="text-xs text-stone-400">Published to<input type="date" className="field mt-1" value={to} onChange={e=>setTo(e.target.value)}/></label>
        <button type="button" className="citem-button-ghost self-end" onClick={reset}>Clear filters</button>
      </div>}
      <p className="mt-3 text-xs text-stone-500">{visible.length} of {scopedSources.length} sources · Inbox contains records without a usable URL or ready file; classification is not verification.</p>
    </section>
    <div className="grid gap-3 lg:grid-cols-[230px_minmax(0,1fr)]"><SourceFolders projectId={projectId} selected={folder} onSelect={id=>{setFolder(id);setChecked([]);setSelected("");reset()}} sourceId={selected} onMemberships={setMemberships} dragIds={dragIds} selectedIds={selectedIds} onBulkDone={()=>{setChecked([]);setDragIds([])}}/>
    <div className={`grid gap-3 ${active?"lg:grid-cols-[minmax(0,1fr)_340px]":""}`}>
      <section className="overflow-hidden rounded-lg border border-stone-800 bg-[#101518]">
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-800 px-4 py-2 text-xs text-stone-400"><label className="flex items-center gap-2"><input type="checkbox" className="accent-amber-600" checked={visibleIds.length>0&&selectedIds.length===visibleIds.length} onChange={e=>setChecked(e.target.checked?visibleIds:[])}/>Select all ({visibleIds.length})</label><span aria-live="polite">{selectedIds.length} selected</span><button type="button" onClick={()=>setChecked([])} disabled={!checked.length} className="text-amber-200 disabled:opacity-40">Clear selection</button></div>
        {visible.map(source=>{const id=s(source.id);return <div key={id} draggable onDragStart={e=>{const ids=selectedIds.includes(id)?selectedIds:[id];setChecked(ids);setDragIds(ids);e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("application/x-citem-sources",JSON.stringify(ids));const badge=document.createElement("div");badge.textContent=ids.length+" sources";badge.style.cssText="position:fixed;top:-100px;left:0;padding:8px 14px;background:#28231b;color:#f2d29a;border:1px solid #a87b3d;border-radius:6px";document.body.appendChild(badge);e.dataTransfer.setDragImage(badge,10,10);requestAnimationFrame(()=>badge.remove());}} onDragEnd={()=>setDragIds([])} className={`flex items-center border-b border-stone-800 last:border-0 ${selectedIds.includes(id)?"bg-amber-900/20":""}`}><input type="checkbox" aria-label={`Select ${s(source.title)}`} className="ml-4 accent-amber-600" checked={selectedIds.includes(id)} onChange={e=>setChecked(e.target.checked?[...selectedIds,id]:selectedIds.filter(x=>x!==id))}/><button type="button" onClick={()=>setSelected(selected===id?"":id)} aria-pressed={selected===id} className={`flex min-w-0 flex-1 cursor-grab items-center gap-3 px-3 py-3 text-left hover:bg-stone-800/50 ${selected===id?"bg-stone-800/60":""}`}>
          <span className="text-xs text-amber-200">{kind(source)==="Documents"?"▤":kind(source)==="References"?"↗":"○"}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-stone-100">{s(source.title)}</span><span className="block truncate text-xs text-stone-500">{s(source.publisher)||"Unknown publisher"} · {kind(source)} · {s(source.published_at).slice(0,10)||"Undated"}{source.archived_at?" · Archived":""}</span></span><span className="shrink-0 text-xs text-stone-400">{noteCounts[id]??0} notes · {annotationCounts[id]??0} annotations</span><span className="text-stone-500">›</span></button></div>})}
        {!visible.length&&<p className="p-6 text-sm text-stone-500">No matching sources.</p>}
      </section>
      {active&&<aside className="self-start rounded-lg border border-stone-800 bg-[#14191d] p-4"><div className="flex justify-between gap-2"><p className="citem-label">{kind(active)}</p><button aria-label="Close details" onClick={()=>setSelected("")}>×</button></div><h3 className="mt-2 break-words font-semibold text-stone-100">{s(active.title)}</h3><p className="mt-2 text-xs text-stone-400">{s(active.publisher)||"Unknown publisher"}</p><p className="mt-3 whitespace-pre-wrap break-words text-sm text-stone-300">{s(active.description)||"No description recorded."}</p><p className="mt-3 whitespace-pre-wrap break-words text-xs text-stone-400">{s(active.collection_rationale)}</p><p className="mt-3 break-all text-xs text-stone-400">{s(active.url)||"No original URL recorded"}</p><p className="mt-3 text-xs text-stone-400">{assetCounts[selected]??0} files · {gapIdsBySource.get(selected)?.length??0} gaps · {requirementIdsBySource.get(selected)?.length??0} requirements · {unprocessedAnnotationCounts[selected]??0} unprocessed</p>
      <form key={selected} action={setSourceReviewStatus} className="mt-4 space-y-2"><input type="hidden" name="projectId" value={projectId}/><input type="hidden" name="sourceId" value={selected}/><label className="text-xs text-stone-400">Manual review<select className="field mt-1" name="reviewStatus" defaultValue={s(active.review_status)||"NOT_REVIEWED"}>{["NOT_REVIEWED","IN_PROGRESS","NEEDS_REVIEW","REVIEWED"].map(v=><option key={v}>{v}</option>)}</select></label><button className="citem-button-ghost" type="submit">Save review</button></form>
      <Link className="citem-button mt-4 block text-center" href={`/projects/${projectId}/sources/${selected}`}>Open source ↗</Link></aside>}
    </div>
    </div>
    <dialog ref={dialog} onCancel={e=>{e.preventDefault();setAdding(false)}} className="m-auto max-h-[90vh] w-[min(760px,94vw)] overflow-auto rounded-lg border border-stone-700 bg-[#14191d] p-5 text-stone-200 backdrop:bg-black/70">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Add source</h2><button type="button" aria-label="Close add source" onClick={()=>setAdding(false)} className="citem-button-ghost">×</button></div>
      <div className="mb-4 flex gap-2">{(["file","url"] as const).map(v=><button key={v} type="button" aria-pressed={mode===v} onClick={()=>setMode(v)} className={mode===v?"citem-button":"citem-button-ghost"}>{v==="file"?"Document / file":"Web reference"}</button>)}</div>
      {adding&&(mode==="file"?<FileSourceForm projectId={projectId} gaps={gaps} requirements={requirements}/>:<UrlSourceForm projectId={projectId} gaps={gaps} requirements={requirements} prefill={webPrefill}/>)}
    </dialog>
  </div>;
}
