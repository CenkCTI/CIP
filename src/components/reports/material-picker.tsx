"use client";
import { PublicationControls } from "./publication-controls";
import { VisualControls } from "./visual-controls";
import { useEffect, useRef, useState } from "react";
import type { Editor, JSONContent } from "@tiptap/react";
import { parseJsonDoc } from "@/lib/reports/schema";
import {
  blocks,
  columns,
  csv,
  display,
  keyOf,
  materialRows,
  type Material,
  type Production,
} from "@/lib/reports/production";

const kinds = [
  "JUDGMENT",
  "FROZEN",
  "SOURCE",
  "SOURCE_CLAIM",
  "ANNOTATION",
  "EVIDENCE",
  "INDICATOR",
  "MITRE",
  "TIMELINE_EVENT",
  "QUESTION",
  "HYPOTHESIS",
  "SESSION",
  "FINDING",
  "ASSUMPTION",
  "QIC_DIMENSION",
  "ACH_EVIDENCE",
  "ACH_HYPOTHESIS",
  "SIGNPOST",
  "OBSERVATION",
  "CANVAS_EDGE",
  "GRAPH_EDGE",
  "INFORMATION_GAP",
  "COLLECTION_REQUIREMENT",
];
type Props = {
  editor: Editor | null;
  projectId: string;
  reportId: string;
  flush: () => Promise<boolean>;
  revision: () => number;
  onCommit: (revision: number, doc: JSONContent) => void;
  refresh: () => void;
};
async function get(url: string, signal?: AbortSignal) {
  const res = await fetch(url, { signal, cache: "no-store" });
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
export function MaterialPicker(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="pw-control"
        disabled={!props.editor}
        onClick={() => setOpen(true)}
      >
        Production tools
      </button>
      {open && <Picker {...props} close={() => setOpen(false)} />}
    </>
  );
}
function Picker({
  editor,
  projectId,
  reportId,
  flush,
  revision,
  onCommit,
  refresh,
  close,
}: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const url = `/api/projects/${projectId}/reports/${reportId}/production`;
  const [state, setState] = useState<Production | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({
    kind: "JUDGMENT",
  });
  const [page, setPage] = useState(0);
  const [list, setList] = useState<{ items: Material[]; more: boolean } | null>(
    null,
  );
  const [selected, select] = useState<Material[]>([]);
  const [notice, tell] = useState("");
  const [busy, lock] = useState(false);
  const [mode, format] = useState("Table");
  const [operation, operationSet] = useState("Insert");
  const [safe, defang] = useState(true);
  const [fields, choose] = useState(columns);
  const [group, groupBy] = useState(false);
  const [expanded, expand] = useState(false);
  const rows = materialRows(selected, safe, fields, group);
  const ids = new Set(selected.map(keyOf));
  const iocs =
    selected.length > 0 && selected.every((x) => x.kind === "INDICATOR");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const abort = new AbortController();
    get(url + "?state=1", abort.signal)
      .then(setState)
      .catch((err) => {
        if (!abort.signal.aborted) tell(err.message);
      });
    return () => {
      abort.abort();
      dialog.close();
    };
  }, [url]);
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams(
      Object.entries(filters).filter(([, v]) => v),
    );
    params.set("page", String(page));
    const timer = setTimeout(
      () =>
        get(url + "?" + params, abort.signal)
          .then((data) => {
            if (!abort.signal.aborted) setList(data);
          })
          .catch((e) => {
            if (!abort.signal.aborted) tell(e.message);
          }),
      220,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [url, page, filters]);
  function filter(key: string, value: string) {
    setFilters({ ...filters, [key]: value });
    setPage(0);
    setList(null);
    tell("");
  }
  function pick(items: Material[]) {
    const next = [
      ...new Map([...selected, ...items].map((x) => [keyOf(x), x])).values(),
    ];
    tell(
      next.length > 25
        ? "Select at most 25 records."
        : next.length < selected.length + items.length
          ? "Duplicate selection skipped."
          : "",
    );
    if (next.length <= 25) select(next);
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(["\uFEFF", csv(rows)], { type: "text/csv;charset=utf-8" }),
    );
    link.download = "indicators.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function commit(
    content: JSONContent[] | null,
    items: Material[],
    link: boolean,
    extra: Record<string, unknown> = {},
    replace = false,
  ) {
    if (!editor || busy || !state) return;
    lock(true);
    tell("");
    try {
      if (!(await flush())) throw Error("Resolve the draft save error first.");
      const before = editor.state;
      const pos = before.selection.$from.depth
        ? before.selection.$from.after(1)
        : before.selection.to;
      const tr = before.tr;
      if (content) {
        const nodes = content.map((node) => editor.schema.nodeFromJSON(node));
        if (replace) tr.replaceWith(0, before.doc.content.size, nodes);
        else tr.insert(pos, nodes);
        tr.doc.check();
        if (!parseJsonDoc(tr.doc.toJSON()).success)
          throw Error("Invalid or oversized document. Select fewer records.");
      }
      const document = content ? tr.doc.toJSON() : null;
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          draft: revision(),
          generation: state.generation,
          revision: state.revision,
          selection: items.map(({ kind, id, token }) => ({ kind, id, token })),
          link,
          document,
          ...extra,
        }),
      });
      const reply = await res.json();
      if (!res.ok) throw Error(reply.error);
      if (content) {
        if (editor.isDestroyed || !editor.state.doc.eq(before.doc))
          throw Error(
            "Draft changed during transfer. Reload to review the saved version.",
          );
        editor.view.dispatch(
          tr.setMeta("preventUpdate", true).scrollIntoView(),
        );
        onCommit(reply.draft, document);
      }
      close();
      refresh();
    } catch (e) {
      tell(e instanceof Error ? e.message : "Transfer failed.");
    } finally {
      lock(false);
    }
  }
  function apply() {
    try {
      void commit(
        operation === "Link" ? null : blocks(selected, mode, rows),
        selected,
        operation !== "Insert",
      );
    } catch (e) {
      tell(String(e));
    }
  }
  return (
    <dialog
      ref={ref}
      className="production-dialog"
      aria-label="Production tools"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="pw-row">
        <h2>Production tools</h2>
        <button className="pw-control ml-auto" disabled={busy} onClick={close}>
          Close
        </button>
      </div>
      {notice && <p role="alert">{notice}</p>}
      <fieldset disabled={busy} className="min-w-0">
        {state && editor && (
          <PublicationControls
            state={state}
            editor={editor}
            commit={commit}
            tell={tell}
            selected={selected}
          />
        )}
        {state && (
          <VisualControls
            selected={selected}
            state={state}
            commit={commit}
            tell={tell}
            url={url}
          />
        )}
        <div className="prod-grid">
          <div>
            <div className="prod-fields">
              <label>
                Material
                <select
                  value={filters.kind}
                  onChange={(e) => filter("kind", e.target.value)}
                >
                  <option value="">All records</option>
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Search
                <input
                  type="search"
                  value={filters.q ?? ""}
                  onChange={(e) => filter("q", e.target.value)}
                />
              </label>
              <label>
                Requirement
                <select onChange={(e) => filter("ir", e.target.value)}>
                  <option value="">All IRs</option>
                  {state?.irs.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.requirement}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Association
                <select onChange={(e) => filter("scope", e.target.value)}>
                  {["all", "direct", "inherited"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <details>
              <summary>More filters · record update dates</summary>
              <div className="prod-fields">
                {(["sources", "sessions"] as const).map((key) => (
                  <label key={key}>
                    {key}
                    <select
                      onChange={(e) => filter(key.slice(0, -1), e.target.value)}
                    >
                      <option value="">All</option>
                      {state?.[key].map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.title}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                {[
                  "publisher",
                  "status",
                  "confidence",
                  "verification",
                  "method",
                  "type",
                  "from",
                  "to",
                ].map((key) => (
                  <label key={key}>
                    {key}
                    <input
                      type={["from", "to"].includes(key) ? "date" : "text"}
                      onChange={(e) => filter(key, e.target.value)}
                    />
                  </label>
                ))}
              </div>
            </details>
            <div className="pw-row">
              <button
                disabled={!page}
                onClick={() => {
                  setList(null);
                  setPage(page - 1);
                }}
              >
                Previous
              </button>{" "}
              Page {page + 1}{" "}
              <button
                disabled={!list?.more}
                onClick={() => {
                  setList(null);
                  setPage(page + 1);
                }}
              >
                Next
              </button>
              <button onClick={() => pick(list?.items ?? [])}>
                Select page
              </button>
              <button onClick={() => expand(!expanded)}>
                {expanded ? "Compact" : "Expand"}
              </button>
            </div>
            {!list && !notice && <p>Loading…</p>}
            {list?.items.length === 0 && <p>No records in this scope.</p>}
            {list?.items.map((x) => (
              <div className="prod-item" key={keyOf(x)}>
                <label>
                  <input
                    type="checkbox"
                    checked={ids.has(keyOf(x))}
                    onChange={(e) =>
                      e.target.checked
                        ? pick([x])
                        : select(selected.filter((y) => keyOf(y) !== keyOf(x)))
                    }
                  />{" "}
                  {x.title}
                </label>
                <small>
                  {x.kind} · {display(x.details.status)}{" "}
                  {display(x.details.confidence)}{" "}
                  {x.details.revision ? "r" + x.details.revision : ""}{" "}
                  {filters.ir
                    ? x.direct_ids?.includes(filters.ir)
                      ? "Direct"
                      : "Inherited"
                    : ""}
                </small>
                <details open={expanded}>
                  <summary>Details</summary>
                  <p>{x.summary}</p>
                  <p>{display(x.details).slice(0, 4000)}</p>
                </details>
              </div>
            ))}
          </div>
          <div>
            <h3>{selected.length} / 25 selected</h3>
            <button onClick={() => select([])}>Clear selection</button>
            {selected.map((x) => (
              <div key={keyOf(x)}>
                <button
                  onClick={() =>
                    select(selected.filter((y) => keyOf(y) !== keyOf(x)))
                  }
                >
                  × {x.title}
                </button>
                {state?.pins[keyOf(x)] && " Already pinned"}
              </div>
            ))}
            <div className="pw-row">
              <select
                aria-label="Action"
                value={operation}
                onChange={(e) => operationSet(e.target.value)}
              >
                {["Insert", "Link", "Insert and link"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                aria-label="Presentation"
                value={mode}
                onChange={(e) => format(e.target.value)}
              >
                {["Table", "Statement", "Summary", "Full", "Card"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            {iocs && (
              <details open>
                <summary>Indicator table</summary>
                <label>
                  <input
                    type="checkbox"
                    checked={safe}
                    onChange={(e) => defang(e.target.checked)}
                  />{" "}
                  Defang display values
                </label>
                <div className="prod-fields">
                  {columns.map((name) => (
                    <label key={name}>
                      <input
                        type="checkbox"
                        checked={fields.includes(name)}
                        onChange={(e) =>
                          choose(
                            e.target.checked
                              ? [...fields, name]
                              : fields.filter((v) => v !== name),
                          )
                        }
                      />
                      {name}
                    </label>
                  ))}
                </div>
                <button disabled={!fields.length} onClick={download}>
                  Download CSV
                </button>
              </details>
            )}
            <label>
              <input
                type="checkbox"
                checked={group}
                onChange={(e) => groupBy(e.target.checked)}
              />{" "}
              Group by IOC tags or ATT&amp;CK tactic
            </label>
            {rows.length > 0 && (
              <div className="prod-preview">
                <table>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={i}>
                        {row.map((cell, j) => (
                          <td key={j}>{cell || "—"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p>
              Insert after the current block. Links preserve the selected
              record, not independent corroboration.
            </p>
            <button
              className="pw-control"
              disabled={!state || !selected.length || (iocs && !fields.length)}
              onClick={apply}
            >
              {operation}
            </button>
            <details>
              <summary>
                Material snapshots ({Object.keys(state?.pins ?? {}).length})
              </summary>
              <p>
                Removing a snapshot leaves separate analytical references
                intact.
              </p>
              {Object.entries(state?.pins ?? {}).map(([k, x]) => (
                <button
                  key={k}
                  onClick={() => commit(null, [], false, { remove: k })}
                >
                  Remove snapshot · {x.title}
                </button>
              ))}
            </details>
          </div>
        </div>
      </fieldset>
    </dialog>
  );
}
