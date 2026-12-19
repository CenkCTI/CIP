"use client";
import { DisseminationPreview } from "./dissemination-preview";

import { AttackMatrixPicker } from "@/components/attack/attack-matrix-picker";
import { FusionDocumentPicker } from "@/components/fusion/fusion-document-picker";
import {
  insertAttackReferences,
  insertFusionReferences,
} from "@/lib/attack/editor-insert";
import { ReportPdfExportLink } from "@/components/reports/report-pdf-export-link";

import { FigureGallery } from "./figure-gallery";
import type { Figure } from "@/lib/reports/visuals";
import { MaterialPicker } from "./material-picker";
import { ReportNavigator } from "./report-navigator";
import { ProductLifecycle } from "./product-lifecycle";
import "./production-workspace.css";
import {
  type ReactNode,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { useAutosave } from "@/components/document-workspace/use-autosave";
import { reportStatuses, reportTypes } from "@/lib/reports/schema";
import { reportEditorExtensions } from "@/lib/reports/editor-extensions";

type Row = Record<string, unknown>;
type Draft = {
  title: string;
  type: (typeof reportTypes)[number];
  status: (typeof reportStatuses)[number];
  content: Record<string, unknown>;
};

const s = (v: unknown) => String(v ?? "");

export function ReportEditor({
  projectId,
  report,
  insertables,
  figures = [],
  files = null,
  versions = [],
  authoritativeVersion = null,
  materials = {},
  bindings = null,
  referenceCount = 0,
  references,
  management,
}: {
  projectId: string;
  report: Row;
  figures?: Figure[];
  files?: Row[] | null;
  versions?: Row[];
  authoritativeVersion?: Row | null;
  materials?: Record<string, Row[] | null>;
  bindings?: Row[] | null;
  referenceCount?: number;
  references?: ReactNode;
  management?: ReactNode;
  insertables: Record<string, Row[]>;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(s(report.title));
  const [type, setType] = useState<(typeof reportTypes)[number]>(
    reportTypes.includes(s(report.type) as (typeof reportTypes)[number])
      ? (s(report.type) as (typeof reportTypes)[number])
      : "TECHNICAL",
  );
  const [status, setStatus] = useState<(typeof reportStatuses)[number]>(
    reportStatuses.includes(s(report.status) as (typeof reportStatuses)[number])
      ? (s(report.status) as (typeof reportStatuses)[number])
      : "DRAFT",
  );
  const [content, setContent] = useState<Record<string, unknown>>(
    report.content as Record<string, unknown>,
  );

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: reportEditorExtensions(),
    content,
    editorProps: {
      attributes: {
        class:
          "min-h-[540px] px-7 pb-24 pt-6 text-[15px] leading-7 text-slate-200 outline-none [&_h1]:mb-4 [&_h1]:mt-7 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:text-white [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-white [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-slate-100 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:my-4 [&_blockquote]:rounded-r [&_blockquote]:border-l-2 [&_blockquote]:border-amber-600 [&_blockquote]:bg-slate-950/30 [&_blockquote]:px-4 [&_blockquote]:py-3 [&_blockquote]:text-slate-300 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-slate-950 [&_pre]:p-3 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-700 [&_td]:p-2 [&_th]:border [&_th]:border-slate-700 [&_th]:p-2",
      },
    },
    onUpdate: ({ editor: updated }) => setContent(updated.getJSON()),
  });

  const snapshot = useMemo<Draft>(
    () => ({ title, type, status, content }),
    [title, type, status, content],
  );
  const autosave = useAutosave({
    snapshot,
    initialRevision: Number(report.draft_revision ?? 0),
    save: async (draft, baseRevision) => {
      const response = await fetch(
        `/api/projects/${projectId}/reports/${s(report.id)}/draft`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...draft, baseRevision }),
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        revision?: number;
        error?: string;
        code?: string;
      };
      if (!response.ok)
        throw new Error(
          payload.code === "EDIT_CONFLICT"
            ? "EDIT_CONFLICT"
            : payload.error || "Autosave failed.",
        );
      return { revision: Number(payload.revision ?? baseRevision + 1) };
    },
  });

  const dirty = autosave.status !== "saved";
  const insertBlock = (kind: string, row: Row) =>
    editor
      ?.chain()
      .focus()
      .insertContent({
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                marks: [{ type: "bold" }],
                text: `${labelForKind(kind)}: `,
              },
              { type: "text", text: titleFor(kind, row) },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: summaryFor(kind, row) || "No summary available.",
              },
            ],
          },
        ],
      })
      .run();

  const [navigator, setNavigator] = useState(true);
  const [inspector, setInspector] = useState(true);
  const [mobile, setMobile] = useState<"left" | "right" | null>(null);
  const [focus, setFocus] = useState(false);
  const [preview, setPreview] = useState(false);
  const [panel, setPanel] = useState("Records");
  const [find, setFind] = useState("");
  const [notice, setNotice] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLElement>(null);
  const observe = useMemo(
    () => (notify: () => void) => {
      const node = root.current;
      if (!node || typeof ResizeObserver === "undefined") return () => {};
      const observer = new ResizeObserver(notify);
      observer.observe(node);
      return () => observer.disconnect();
    },
    [],
  );
  const compact = useSyncExternalStore(
    observe,
    () => !!root.current?.clientWidth && root.current.clientWidth < 1000,
    () => false,
  );
  const open = (name: string) => {
    setPanel(name);
    setFocus(false);
    setInspector(true);
    setMobile(compact ? "right" : null);
    if (right.current) right.current.scrollTop = 0;
    requestAnimationFrame(() => right.current?.focus({ preventScroll: true }));
  };
  function toggle(side: "left" | "right") {
    setFocus(false);
    if (compact) {
      setMobile(mobile === side ? null : side);
      return;
    }
    if (side === "left") setNavigator(!navigator || focus);
    else setInspector(!inspector || focus);
  }
  async function go(id: string) {
    if (await autosave.flush())
      router.push(`/projects/${projectId}/reports${id ? "/" + id : ""}`);
  }
  const words = editor?.getText().match(/\S+/gu)?.length ?? 0;
  function search() {
    if (!editor || !find.trim()) return;
    const matches: number[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;
      const i = node.text.indexOf(find);
      for (
        let start = i;
        start !== -1;
        start = node.text.indexOf(find, start + find.length)
      )
        matches.push(pos + start);
    });
    if (!matches.length) {
      setNotice("No matching text");
      return;
    }
    const idx = matches.findIndex((n) => n >= editor.state.selection.to);
    const from = matches[Math.max(idx, 0)];
    editor
      .chain()
      .focus()
      .setTextSelection({ from, to: from + find.length })
      .scrollIntoView()
      .run();
    setNotice(`${Math.max(idx, 0) + 1} / ${matches.length}`);
  }
  const settings = ["Settings", "History", "Review"].includes(panel);
  const selectedKind: Record<string, string> = {
    IOC: "indicators",
    "ATT&CK": "mitre_techniques",
    Claims: "evidence",
  };
  const materialRoutes: Record<string, string> = {
    Judgments: "judgments",
    Sources: "sources",
    Claims: "source-claims",
    "Structured Analysis": "analysis",
  };
  const controls = [
    "Records",
    "Judgments",
    "Sources",
    "Claims",
    "IOC",
    "ATT&CK",
    "Structured Analysis",
    "Visuals",
    "References",
    "Settings",
    "Review",
    "History",
    "Export",
  ];
  return (
    <div
      ref={root}
      className="pw"
      data-focus={focus}
      data-mobile={mobile ?? ""}
      onKeyDown={(e) => {
        if (
          e.key === "Escape" &&
          !e.defaultPrevented &&
          !(e.target as HTMLElement).closest("dialog,[role=dialog]")
        ) {
          if (mobile) setMobile(null);
          else if (focus) setFocus(false);
        }
      }}
    >
      <header>
        <div className="pw-row">
          <button className="pw-control" onClick={() => go("")}>
            ← Reports
          </button>
          <input
            aria-label="Report title"
            className="pw-title"
            value={title}
            readOnly={preview}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Untitled report"
          />
          <AutosaveState
            status={autosave.status}
            retry={() => void autosave.retry()}
          />
        </div>
        <div className="pw-row pw-info">
          <label>
            Type{" "}
            <select
              aria-label="Report type"
              disabled={preview}
              value={type}
              onChange={(event) => setType(event.target.value as typeof type)}
            >
              {reportTypes.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Editor{" "}
            <select
              aria-label="Report status"
              disabled={preview}
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as typeof status)
              }
            >
              {reportStatuses.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <span>Product · {s(report.product_type).replaceAll("_", " ")}</span>
          <span>Lifecycle · {s(report.lifecycle_status)}</span>
          <span>
            Latest confidence ·{" "}
            {s(versions[0]?.confidence_snapshot) || "Unrated"}
          </span>
          <span>{words} words</span>
        </div>
        <div className="pw-row">
          <button
            className="pw-control"
            aria-controls="pw-nav"
            aria-expanded={compact ? mobile === "left" : navigator && !focus}
            onClick={() => toggle("left")}
          >
            Outline
          </button>
          <button
            className="pw-control"
            aria-controls="pw-inspector"
            aria-expanded={compact ? mobile === "right" : inspector && !focus}
            onClick={() => toggle("right")}
          >
            Inspector
          </button>
          <button className="pw-control" onClick={() => open("References")}>
            {referenceCount + (bindings?.length ?? 0)}{" "}
            {bindings === null ? "legacy " : ""}
            {referenceCount + (bindings?.length ?? 0) === 1
              ? "reference"
              : "references"}
          </button>
          {["Review", "History", "Export"].map((name) => (
            <button
              key={name}
              className="pw-control"
              onClick={() => open(name)}
            >
              {name}
            </button>
          ))}
          <button
            className="pw-control"
            aria-pressed={preview}
            disabled={!editor}
            onClick={() => {
              editor?.setEditable(preview, false);
              setPreview(!preview);
              setMobile(null);
            }}
          >
            {preview ? "Edit draft" : "Preview"}
          </button>
          <button
            className="pw-control"
            aria-pressed={focus}
            onClick={() => {
              setFocus(!focus);
              setMobile(null);
            }}
          >
            {focus ? "Exit focus" : "Focus"}
          </button>
        </div>
      </header>
      <div
        className="pw-grid"
        data-nav={navigator && !focus}
        data-inspect={inspector && !focus}
      >
        <aside id="pw-nav" aria-label="Report navigator">
          <button className="pw-close" onClick={() => setMobile(null)}>
            ← Document
          </button>
          <ReportNavigator
            editor={editor}
            current={s(report.id)}
            files={files}
            go={go}
            preview={preview}
            close={() => setMobile(null)}
          />
        </aside>
        <section className="pw-document" aria-label="Document editor">
          <div hidden={preview}>
            <Toolbar editor={editor} />
            <div className="pw-row pw-tools">
              <MaterialPicker
                editor={editor}
                projectId={projectId}
                reportId={s(report.id)}
                flush={autosave.flush}
                revision={autosave.revision}
                onCommit={(revision, doc) => {
                  autosave.adopt(revision, (next) => next.content === doc);
                  setContent(doc);
                }}
                refresh={() => router.refresh()}
              />
              <AttackMatrixPicker
                projectId={projectId}
                mode="document"
                label="Insert ATT&CK TTP table"
                onInsert={(rows) => insertAttackReferences(editor, rows)}
              />
              <FusionDocumentPicker
                projectId={projectId}
                onInsert={(rows, summary) =>
                  insertFusionReferences(editor, rows, summary)
                }
              />
              <form
                className="flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  search();
                }}
              >
                <input
                  aria-label="Find text"
                  placeholder="Find text"
                  type="search"
                  value={find}
                  onChange={(e) => {
                    setFind(e.target.value);
                    setNotice("");
                  }}
                />
                <button className="pw-control" disabled={!find.trim()}>
                  Find next
                </button>
                <small role="status">{notice}</small>
              </form>
            </div>
          </div>
          <div hidden={!preview} className="pw-preview">
            Draft preview · Read only
          </div>
          <div className="pw-scroll">
            <div className="mx-auto max-w-4xl">
              <EditorContent editor={editor} />
              <FigureGallery figures={figures} />
            </div>
          </div>
        </section>
        <aside
          id="pw-inspector"
          tabIndex={-1}
          ref={right}
          aria-label="Intelligence material inspector"
        >
          <button className="pw-close" onClick={() => setMobile(null)}>
            ← Document
          </button>
          <h2>Material inspector</h2>
          <div className="pw-tabs" role="group" aria-label="Inspector views">
            {controls.map((name) => (
              <button
                key={name}
                aria-pressed={panel === name}
                onClick={() => open(name)}
              >
                {name === "Claims"
                  ? "Claims & evidence"
                  : name === "Settings"
                    ? "Product settings"
                    : name}
              </button>
            ))}
          </div>
          {materialRoutes[panel] && (
            <section>
              <h3>{panel}</h3>
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={`/projects/${projectId}/${materialRoutes[panel]}`}
              >
                Open {panel} ↗
              </a>
              {!materials[panel] ? (
                <p>Preview unavailable.</p>
              ) : (
                <>
                  <p>
                    {materials[panel].length} loaded ·{" "}
                    {panel === "Sources" ? "up to 200" : "latest 50"}
                  </p>
                  {materials[panel].map((row) => (
                    <details key={s(row.id ?? row.judgment_id)}>
                      <summary>
                        {s(row.title ?? row.label ?? row.claim_summary)}
                      </summary>
                      <p>
                        {[
                          "method",
                          "status",
                          "confidence",
                          "revision",
                          "claim_kind",
                          "updated_at",
                          "archived_at",
                        ]
                          .filter((key) => row[key] != null)
                          .map(
                            (key) =>
                              key.replaceAll("_", " ") + " · " + s(row[key]),
                          )
                          .join(" / ") || "No additional metadata"}
                      </p>
                      {row.review_required === true && (
                        <strong>Review required</strong>
                      )}
                    </details>
                  ))}
                </>
              )}
            </section>
          )}
          {panel === "Visuals" && (
            <section>
              <h3>Investigation visuals</h3>
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={`/projects/${projectId}/canvas`}
              >
                Open analysis canvas ↗
              </a>
            </section>
          )}
          {(panel === "Records" || selectedKind[panel]) && (
            <InsertPanel
              key={panel}
              data={
                panel === "Records"
                  ? insertables
                  : {
                      [selectedKind[panel]]:
                        insertables[selectedKind[panel]] ?? [],
                    }
              }
              disabled={preview}
              onInsert={(kind, row) => {
                insertBlock(kind, row);
                setMobile(null);
              }}
            />
          )}
          <div hidden={panel !== "References"}>
            <h3>Revision links</h3>
            {bindings === null ? (
              <p>
                Revision links unavailable. Existing references remain
                accessible.
              </p>
            ) : bindings.length === 0 ? (
              <p>No pinned analytical revisions.</p>
            ) : (
              bindings.map((x) => (
                <p key={s(x.id)}>
                  {s(x.label)} · r{s(x.revision)} · {s(x.purpose)}{" "}
                  {x.latestRevision == null
                    ? "· Source unavailable"
                    : Number(x.latestRevision) > Number(x.revision)
                      ? "· Newer revision available"
                      : ""}
                </p>
              ))
            )}
            {references}
          </div>
          <div hidden={!settings}>
            <ProductLifecycle
              projectId={projectId}
              report={report}
              versions={versions}
              authoritativeVersion={authoritativeVersion}
              view={panel as "Settings" | "Review" | "History"}
              draftRevision={autosave.revision}
            />
            <div hidden={panel !== "Settings"}>{management}</div>
          </div>
          <div hidden={panel !== "Export"}>
            <DisseminationPreview
              base={`/api/projects/${projectId}/reports/${s(report.id)}/export`}
              flush={autosave.flush}
              versions={versions}
            />
            <Exports
              projectId={projectId}
              reportId={s(report.id)}
              dirty={dirty}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

function AutosaveState({
  status,
  retry,
}: {
  status: string;
  retry: () => void;
}) {
  if (status === "error")
    return (
      <button
        type="button"
        onClick={retry}
        className="shrink-0 text-xs text-red-300 hover:text-red-200"
      >
        Save failed · Retry
      </button>
    );
  if (status === "conflict")
    return (
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="shrink-0 text-xs text-amber-300 hover:text-amber-200"
      >
        Changed elsewhere · Reload
      </button>
    );
  return (
    <span className="shrink-0 text-xs text-slate-500" aria-live="polite">
      {status === "saving"
        ? "Saving…"
        : status === "dirty"
          ? "Unsaved"
          : "Saved"}
    </span>
  );
}

function Toolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return null;
  const button = (label: string, active: boolean, action: () => void) => (
    <button
      type="button"
      aria-label={
        (
          {
            B: "Bold",
            I: "Italic",
            "•": "Bullet list",
            "1.": "Numbered list",
            "↶": "Undo",
            "↷": "Redo",
          } as Record<string, string>
        )[label] ?? label
      }
      onClick={action}
      className={`rounded px-2 py-1 text-xs ${active ? "bg-slate-700 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="sticky top-0 z-10 flex flex-wrap gap-1 border-b border-slate-800 bg-[#172016]/95 px-4 py-2 backdrop-blur">
      {button("H1", editor.isActive("heading", { level: 1 }), () =>
        editor.chain().focus().toggleHeading({ level: 1 }).run(),
      )}
      {button("H2", editor.isActive("heading", { level: 2 }), () =>
        editor.chain().focus().toggleHeading({ level: 2 }).run(),
      )}
      {button("H3", editor.isActive("heading", { level: 3 }), () =>
        editor.chain().focus().toggleHeading({ level: 3 }).run(),
      )}
      <span className="mx-1 border-l border-slate-700" />
      {button("B", editor.isActive("bold"), () =>
        editor.chain().focus().toggleBold().run(),
      )}
      {button("I", editor.isActive("italic"), () =>
        editor.chain().focus().toggleItalic().run(),
      )}
      {button("•", editor.isActive("bulletList"), () =>
        editor.chain().focus().toggleBulletList().run(),
      )}
      {button("1.", editor.isActive("orderedList"), () =>
        editor.chain().focus().toggleOrderedList().run(),
      )}
      {button("Quote", editor.isActive("blockquote"), () =>
        editor.chain().focus().toggleBlockquote().run(),
      )}
      {button("Code", editor.isActive("codeBlock"), () =>
        editor.chain().focus().toggleCodeBlock().run(),
      )}
      {button("Link", editor.isActive("link"), () => {
        const previous = editor.getAttributes("link").href as
          string | undefined;
        const href = window.prompt("HTTP/HTTPS URL", previous ?? "https://");
        if (href === null) return;
        if (!href.trim()) editor.chain().focus().unsetLink().run();
        else editor.chain().focus().setLink({ href: href.trim() }).run();
      })}
      {button("Table", editor.isActive("table"), () =>
        editor
          .chain()
          .focus()
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run(),
      )}
      <span className="mx-1 border-l border-slate-700" />
      {button("Inline code", editor.isActive("code"), () =>
        editor.chain().focus().toggleCode().run(),
      )}
      {editor.isActive("table") && (
        <>
          {button("+ Row", false, () =>
            editor.chain().focus().addRowAfter().run(),
          )}
          {button("+ Column", false, () =>
            editor.chain().focus().addColumnAfter().run(),
          )}
        </>
      )}
      {button("↶", false, () => editor.chain().focus().undo().run())}
      {button("↷", false, () => editor.chain().focus().redo().run())}
    </div>
  );
}

function Exports({
  projectId,
  reportId,
  dirty,
}: {
  projectId: string;
  reportId: string;
  dirty: boolean;
}) {
  return (
    <div className="card">
      <h3 className="font-semibold text-white">Downloads</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        <ReportPdfExportLink
          href={`/api/projects/${projectId}/reports/${reportId}/export/pdf`}
          disabled={dirty}
        />
        {["md", "html"].map((format) => (
          <a
            key={format}
            className={`rounded border border-slate-700 px-3 py-2 text-sm ${dirty ? "cursor-not-allowed opacity-50" : "hover:border-amber-700"}`}
            href={
              dirty
                ? undefined
                : `/api/projects/${projectId}/reports/${reportId}/export/${format}`
            }
            aria-disabled={dirty}
          >
            {dirty
              ? `Saving before ${format.toUpperCase()}`
              : `Download ${format.toUpperCase()}`}
          </a>
        ))}
      </div>
    </div>
  );
}

function InsertPanel({
  data,
  onInsert,
  disabled,
}: {
  data: Record<string, Row[]>;
  disabled: boolean;
  onInsert: (kind: string, row: Row) => void;
}) {
  const [query, setQuery] = useState("");
  const entries = useMemo(
    () =>
      Object.entries(data)
        .flatMap(([kind, rows]) => rows.map((row) => ({ kind, row })))
        .filter(({ kind, row }) =>
          `${labelForKind(kind)} ${titleFor(kind, row)}`
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .slice(0, 80),
    [data, query],
  );

  return (
    <div className="card">
      <h3 className="font-semibold text-white">Add CİTEM object</h3>
      <p className="mt-1 text-xs text-slate-500">
        Insert IOC, CVE, malware, campaign and other Investigation records into
        the draft.
      </p>
      <input
        className="field mt-3"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Search project records"
        placeholder="Search project records"
      />
      <div className="mt-3 max-h-[420px] space-y-2 overflow-auto">
        {entries.map(({ kind, row }) => (
          <button
            key={`${kind}-${s(row.id)}`}
            type="button"
            disabled={disabled}
            onClick={() => onInsert(kind, row)}
            className="block w-full rounded border border-slate-800 p-2 text-left text-sm hover:border-amber-700/70"
          >
            <span className="text-xs font-semibold text-amber-300">
              {labelForKind(kind)}
            </span>
            <br />
            <span className="text-slate-200">{titleFor(kind, row)}</span>
            <span className="block line-clamp-2 text-xs text-slate-400">
              {summaryFor(kind, row)}
            </span>
          </button>
        ))}
        {!entries.length && (
          <p className="py-4 text-center text-xs text-slate-500">
            No matching records.
          </p>
        )}
      </div>
    </div>
  );
}

function labelForKind(kind: string) {
  const labels: Record<string, string> = {
    research_notes: "NOTE",
    evidence: "EVIDENCE",
    timeline_events: "TIMELINE",
    project_tasks: "TASK",
    threat_actors: "ACTOR",
    campaigns: "CAMPAIGN",
    indicators: "IOC",
    malware: "MALWARE",
    cves: "CVE",
    mitre_techniques: "MITRE",
  };
  return labels[kind] ?? kind.replaceAll("_", " ").toUpperCase();
}

function titleFor(kind: string, row: Row) {
  return (
    s(row.title) ||
    s(row.name) ||
    s(row.event_name) ||
    s(row.task_name) ||
    s(row.value) ||
    s(row.cve_id) ||
    `${s(row.technique_id)} ${s(row.technique_name)}`.trim() ||
    s(row.id)
  );
}

function summaryFor(kind: string, row: Row) {
  const fields: Record<string, string[]> = {
    research_notes: ["content", "updated_at"],
    evidence: ["type", "description", "source_url", "collection_date"],
    timeline_events: ["event_date", "description"],
    project_tasks: ["status", "priority", "deadline", "description"],
    threat_actors: ["aliases", "country", "motivations", "description"],
    campaigns: ["description", "start_date", "end_date", "targets"],
    indicators: [
      "value",
      "type",
      "confidence",
      "source",
      "first_seen",
      "last_seen",
    ],
    malware: ["name", "family", "description", "behavior"],
    cves: [
      "cve_id",
      "severity",
      "affected_product",
      "exploit_status",
      "description",
    ],
    mitre_techniques: [
      "technique_id",
      "technique_name",
      "tactic",
      "description",
    ],
  };
  const safeFields = fields[kind] ?? ["description", "type", "status"];
  return safeFields
    .map((field) => {
      const value = row[field];
      const text = Array.isArray(value) ? value.join(", ") : s(value);
      return text ? `${field}: ${text}` : "";
    })
    .filter(Boolean)
    .join(" · ")
    .slice(0, 1500);
}
