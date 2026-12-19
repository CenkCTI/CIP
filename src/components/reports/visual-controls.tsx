"use client";
import { useState } from "react";
import type { Material, Production } from "@/lib/reports/production";
import { display, para, table } from "@/lib/reports/production";
import {
  achMatrix,
  figureSchema,
  visualRows,
  matrixReport,
  type Entry,
  type Figure,
} from "@/lib/reports/visuals";
import type { Commit } from "./publication-controls";
import { FigureGallery } from "./figure-gallery";
const visualTypes = [
  "Attack chain",
  "Canvas / graph",
  "Timeline",
  "ASSUMPTION",
  "QIC_DIMENSION",
  "SIGNPOST",
  "FINDING",
  "ACH",
  "PNG",
];
const initial = {
  caption: "",
  alt: "",
  source: "",
  width: 85,
  align: "center" as const,
  include: false,
};
type Stage = {
  name: string;
  description: string;
  status: string;
  technique: string;
  source: string;
  confidence: string;
  notes: string;
};
const blank: Stage = {
  name: "",
  description: "",
  status: "Potential",
  technique: "",
  source: "",
  confidence: "",
  notes: "",
};
function draw(rows: string[][], kind: string, horizontal: boolean) {
  const values = rows.slice(1);
  if (!values.length || values.length > (horizontal ? 6 : 14))
    throw Error(
      "Select 1–6 horizontal or 1–14 vertical items. Use a table for longer timelines.",
    );
  const graph = kind === "Canvas / graph";
  const width = horizontal ? values.length * 320 : 1100,
    height = horizontal ? 350 : values.length * 144 + 20;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas unavailable.");
  c.fillStyle = "#101c16";
  c.fillRect(0, 0, width, height);
  const fit = (s: string, w: number) => {
    let v = s.slice(0, 180);
    while (c.measureText(v + "…").width > w) v = v.slice(0, -1);
    return v === s ? v : v + "…";
  };
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    sub: string,
    dash: boolean,
  ) => {
    c.strokeStyle = dash ? "#e6b866" : "#84d2b2";
    c.setLineDash(dash ? [9, 5] : []);
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
    c.fillStyle = "#f4e3bf";
    c.font = "bold 22px sans-serif";
    c.fillText(fit(text, w - 30), x + 14, y + 38);
    c.fillStyle = "#e0eae4";
    c.font = "18px sans-serif";
    c.fillText(fit(sub, w - 30), x + 14, y + 74);
  };
  values.forEach((v, i) => {
    const y = 16 + i * 144;
    if (graph) {
      box(18, y, 368, 106, v[0], v[1], false);
      box(714, y, 368, 106, v[3], v[4], false);
      c.fillText(fit(v[2], 285), 402, y + 38);
      c.fillText(v[5], 402, y + 92);
      c.setLineDash(v[5] === "Observed" ? [] : [6, 5]);
      c.beginPath();
      c.moveTo(386, y + 56);
      c.lineTo(710, y + 56);
      c.stroke();
      c.fillText("▶", 691, y + 62);
    } else {
      const attack = kind === "Attack chain",
        status = attack ? v[2] : v[2] || "Unknown";
      const title = attack ? v[0] : v[1],
        desc = attack ? v[1] : v[0];
      const dash = attack
        ? status === "Potential"
        : !v[0] || v[0] === "Unknown";
      if (horizontal) {
        box(i * 320 + 10, 65, 278, 200, title, status, dash);
        c.fillText(fit(desc, 250), i * 320 + 24, 184);
        if (i + 1 < values.length) c.fillText("→", 291 + i * 320, 165);
      } else {
        box(
          22,
          y,
          1056,
          108,
          i + 1 + " · " + title,
          status + " — " + desc,
          dash,
        );
        if (i + 1 < values.length) c.fillText("↓", 545, y + 133);
      }
    }
  });
  return canvas.toDataURL("image/png");
}
export function VisualControls({
  selected,
  state,
  commit,
  tell,
  url,
}: {
  selected: Material[];
  state: Production;
  commit: Commit;
  tell: (s: string) => void;
  url: string;
}) {
  const [kind, choose] = useState(visualTypes[0]);
  const [meta, set] = useState<Omit<Figure, "data">>(initial);
  const [data, image] = useState("");
  const [orientation, orient] = useState("Vertical");
  const [edgeState, markEdge] = useState<Record<string, string>>({});
  const [stages, edit] = useState<Stage[]>([]);
  const [entries, load] = useState<Entry[]>([]);
  const [session, scope] = useState("");
  const [excluded, exclude] = useState<string[]>([]);
  const [working, workingSet] = useState(false);
  const figures = state.figures as Figure[];
  const graph = kind === "Canvas / graph",
    chain = kind === "Attack chain",
    timeline = kind === "Timeline",
    ach = kind === "ACH";
  const drawing = graph || chain || (timeline && orientation !== "Table");
  const one =
    selected.length === 1 && selected[0].kind === "SESSION"
      ? selected[0]
      : null;
  const current = one?.id + ":" + one?.token;
  async function matrix() {
    if (!one) return;
    workingSet(true);
    try {
      const res = await fetch(
        url + "?matrix=" + one.id + "&revision=" + one.details.revision,
        { cache: "no-store" },
      );
      if (!res.ok)
        throw Error(
          "Matrix unavailable, oversized or revised. Select a current ACH session.",
        );
      const list = (await res.json()) as Entry[];
      achMatrix(list);
      scope(current);
      load(list);
      exclude([]);
    } catch (e) {
      tell(String(e));
    } finally {
      workingSet(false);
    }
  }
  async function file(blob?: File) {
    if (!blob) return;
    if (blob.type !== "image/png" || blob.size > 800000) {
      tell("Use a PNG up to 800 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result);
      if (!value.startsWith("data:image/png;base64,iVBORw0KGgo")) {
        tell("Invalid PNG signature.");
        return;
      }
      image(value);
    };
    reader.readAsDataURL(blob);
  }
  function fromRecords() {
    if (!selected.length) return;
    edit(
      selected.map((x) => ({
        ...blank,
        name: x.title,
        description: x.summary ?? "",
        source: display(x.details.sourceTitle),
        technique: display(x.details.technique),
        confidence: display(x.details.confidence),
        notes: display(x.details.status),
      })),
    );
  }
  function insert() {
    try {
      if (ach) {
        if (!one || current !== session)
          throw Error("Load the selected session first.");
        const rows = achMatrix(entries, excluded);
        const labels = entries
          .filter((x) => excluded.includes(x.id))
          .map((x) => display(x.data.statement));
        void commit(
          matrixReport(rows, labels, Number(one.details.revision)),
          [one],
          true,
        );
        return;
      }
      let rows: string[][] = [];
      if (chain) {
        if (!stages.length || stages.some((x) => !x.name.trim()))
          throw Error("Name each stage.");
        rows = [
          [
            "Stage",
            "Description",
            "Evidence state",
            "Technique",
            "Source",
            "Confidence",
            "Notes",
          ],
          ...stages.map((x) => [
            x.name,
            x.description,
            x.status,
            x.technique,
            x.source,
            x.confidence,
            x.notes,
          ]),
        ];
      } else if (graph) {
        if (
          !selected.length ||
          selected.some((x) => !["CANVAS_EDGE", "GRAPH_EDGE"].includes(x.kind))
        )
          throw Error("Select canvas or graph edges.");
        const nodes = new Map<unknown, number>();
        const label = (id: unknown) => {
          if (!nodes.has(id)) nodes.set(id, nodes.size + 1);
          return "Node " + nodes.get(id);
        };
        rows = [
          [
            "From",
            "Label",
            "Relationship",
            "To",
            "Label",
            "Evidence state",
            "Rationale",
          ],
          ...selected.map((x) => {
            const d = x.details;
            return [
              label(d.fromId),
              display(d.from || d.fromType),
              display(d.relation),
              label(d.toId),
              display(d.to || d.toType),
              edgeState[x.kind + x.id] || "Proposed",
              x.summary ?? "",
            ];
          }),
        ];
      } else if (kind !== "PNG") rows = visualRows(kind, selected);
      const items = kind === "PNG" || chain ? [] : selected;
      const title =
        kind === "SIGNPOST"
          ? "Manual monitoring plan · not observations"
          : kind === "ASSUMPTION"
            ? "Key assumptions"
            : kind === "QIC_DIMENSION"
              ? "Quality of information"
              : kind;
      const content = rows.length
        ? [para(title, 3), table(rows), para("")]
        : null;
      if (!drawing && kind !== "PNG") {
        void commit(content, items, true);
        return;
      }
      const next = figureSchema.safeParse({
        ...meta,
        data: drawing ? draw(rows, kind, orientation === "Horizontal") : data,
      });
      if (!next.success || figures.length >= 10)
        throw Error(
          "Provide a caption, alternative text and source. Limit 10 figures, 800 KB each.",
        );
      void commit(content, items, !!items.length, {
        figures: [...figures, next.data],
      });
    } catch (e) {
      tell(e instanceof Error ? e.message : "Unable to create visual.");
    }
  }
  function field(i: number, key: keyof Stage, value: string) {
    const next = stages.slice();
    next[i] = { ...(next[i] ?? blank), [key]: value };
    edit(next);
  }
  return (
    <details
      onPaste={(e) => {
        if (kind === "PNG" && e.clipboardData.files.length) {
          e.preventDefault();
          void file(e.clipboardData.files[0]);
        }
      }}
    >
      <summary>Visual reporting · {figures.length} figures</summary>
      <p>
        Choose material below first. Diagrams include accessible table data in
        the draft. Figures appear after the text.
      </p>
      <select
        aria-label="Visual type"
        value={kind}
        onChange={(e) => {
          choose(e.target.value);
          orient("Vertical");
          edit([]);
          image("");
          set(initial);
        }}
      >
        {visualTypes.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      {(chain || timeline) && (
        <select
          aria-label="Layout"
          value={orientation}
          onChange={(e) => orient(e.target.value)}
        >
          {["Vertical", "Horizontal", ...(timeline ? ["Table"] : [])].map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
      )}
      {chain && (
        <>
          <button onClick={fromRecords}>
            Use selected records in selection order
          </button>
          <button
            disabled={stages.length >= 14}
            onClick={() => edit([...stages, blank])}
          >
            Add stage
          </button>
          {stages.map((x, i) => (
            <div className="prod-fields" key={i}>
              {(Object.keys(blank) as (keyof Stage)[]).map((k) => (
                <label key={k}>
                  {k}
                  {k === "status" ? (
                    <select
                      value={x.status}
                      onChange={(e) => field(i, k, e.target.value)}
                    >
                      {["Potential", "Reported", "Observed"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={x[k]}
                      maxLength={400}
                      onChange={(e) => field(i, k, e.target.value)}
                    />
                  )}
                </label>
              ))}
              <button
                onClick={() => edit(stages.filter((_, idx) => idx !== i))}
              >
                Remove stage
              </button>
            </div>
          ))}
        </>
      )}
      {graph &&
        selected.map((x) => (
          <label key={x.id}>
            {x.title} · {display(x.details.relation)}
            <select
              value={edgeState[x.kind + x.id] || "Proposed"}
              onChange={(e) =>
                markEdge({ ...edgeState, [x.kind + x.id]: e.target.value })
              }
            >
              <option>Proposed</option>
              <option>Observed</option>
            </select>
          </label>
        ))}
      {ach && (
        <>
          <button disabled={!one || working} onClick={matrix}>
            Load complete ACH session
          </button>
          {current === session &&
            entries
              .filter((x) => x.kind === "ACH_EVIDENCE")
              .map((x) => (
                <div key={x.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={excluded.includes(x.id)}
                      onChange={(e) =>
                        exclude(
                          e.target.checked
                            ? [...excluded, x.id]
                            : excluded.filter((id) => id !== x.id),
                        )
                      }
                    />{" "}
                    Exclude for sensitivity · {display(x.data.statement)}
                  </label>
                </div>
              ))}
        </>
      )}
      {kind === "PNG" && (
        <label>
          Upload or paste an RGB/RGBA PNG
          <input
            type="file"
            accept="image/png"
            onChange={(e) => void file(e.target.files?.[0])}
          />
        </label>
      )}
      {(drawing || kind === "PNG") && (
        <div className="prod-fields">
          {(["caption", "alt", "source"] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                value={meta[k]}
                maxLength={300}
                onChange={(e) => set({ ...meta, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Alignment
            <select
              value={meta.align}
              onChange={(e) =>
                set({ ...meta, align: e.target.value as Figure["align"] })
              }
            >
              {["left", "center", "right"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Width {meta.width}%
            <input
              type="range"
              min={25}
              max={100}
              value={meta.width}
              onChange={(e) => set({ ...meta, width: Number(e.target.value) })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={meta.include}
              onChange={(e) => set({ ...meta, include: e.target.checked })}
            />{" "}
            Include image in exports (document tables always export)
          </label>
        </div>
      )}
      <button onClick={insert}>Insert visual</button>
      {figures.map((f, i) => (
        <details key={i}>
          <summary>
            Figure {i + 1} · {f.caption}
          </summary>
          <FigureGallery figures={[f]} />
          <button
            onClick={() =>
              commit(null, [], false, {
                figures: figures.filter((_, j) => i !== j),
              })
            }
          >
            Remove draft figure
          </button>
          <button
            onClick={() =>
              commit(null, [], false, {
                figures: figures.map((x, j) =>
                  j === i ? { ...x, include: !x.include } : x,
                ),
              })
            }
          >
            Toggle image export
          </button>
        </details>
      ))}
    </details>
  );
}
