"use client";
import { useState } from "react";
import type { Editor, JSONContent } from "@tiptap/react";
import {
  markings,
  levels,
  fields,
  templates,
  template,
  citationText,
  citationIndex,
  register,
  renumber,
} from "@/lib/reports/publication";
import {
  keyOf,
  type Material,
  type Production,
} from "@/lib/reports/production";

export type Commit = (
  content: JSONContent[] | null,
  items: Material[],
  link: boolean,
  extra?: Record<string, unknown>,
  replace?: boolean,
) => Promise<void>;
export function PublicationControls({
  editor,
  state,
  selected,
  commit,
  tell,
}: {
  editor: Editor;
  state: Production;
  selected: Material[];
  commit: Commit;
  tell: (s: string) => void;
}) {
  const [meta, set] = useState({
    ...state.metadata,
    Language: state.metadata.Language || "EN",
  } as Record<string, string>);
  const [layout, choose] = useState("");
  const [locator, locate] = useState("");
  const chosen = meta.Levels?.split(",").filter(Boolean) ?? [];
  const update = (key: string, value: string) => set({ ...meta, [key]: value });
  function cite(add: boolean) {
    try {
      const items = add ? selected : [];
      const { entries, text } = register(citationIndex(meta), items, locator);
      const tr = editor.state.tr;
      if (add) {
        const end = tr.selection.$to;
        if (!end.parent.isTextblock || end.parent.type.name === "codeBlock")
          throw Error("Place the cursor in report prose.");
        tr.insert(end.pos, editor.schema.nodeFromJSON(citationText(text)));
      }
      const pins = {
        ...state.pins,
        ...Object.fromEntries(items.map((x) => [keyOf(x), x])),
      };
      const result = renumber(tr.doc.toJSON(), entries, pins, meta.Language);
      if (!result.body.length) throw Error("Empty report.");
      void commit(
        result.body,
        items,
        true,
        { metadata: { ...meta, citationIndex: JSON.stringify(result.index) } },
        true,
      );
    } catch (e) {
      tell(e instanceof Error ? e.message : "Invalid citation mapping.");
    }
  }
  return (
    <>
      <details>
        <summary>Product metadata &amp; templates</summary>
        <p>
          Title, type and lifecycle remain in the workspace. Creation, approval
          and issue dates follow the report history.
        </p>
        <div className="prod-fields">
          <label>
            Language
            <select
              value={meta.Language}
              onChange={(e) => update("Language", e.target.value)}
            >
              <option value="EN">English</option>
              <option value="TR">Türkçe</option>
            </select>
          </label>
          <label>
            TLP 2.0
            <select
              value={meta.TLP ?? ""}
              onChange={(e) => update("TLP", e.target.value)}
            >
              {markings.map((m) => (
                <option key={m} value={m}>
                  {m || "Not assigned"}
                </option>
              ))}
            </select>
          </label>
          {fields.map((name) => (
            <label key={name}>
              {name}
              <input
                type={name === "Review date" ? "date" : "text"}
                maxLength={1200}
                value={meta[name] ?? ""}
                onChange={(e) => update(name, e.target.value)}
              />
            </label>
          ))}
        </div>
        <p>
          Handling marks do not enforce permissions or government
          classification.
        </p>
        {levels.map((x) => (
          <label key={x}>
            <input
              type="checkbox"
              checked={chosen.includes(x)}
              onChange={(e) =>
                update(
                  "Levels",
                  (e.target.checked
                    ? [...chosen, x]
                    : chosen.filter((y) => y !== x)
                  ).join(","),
                )
              }
            />{" "}
            {x}{" "}
          </label>
        ))}
        <div className="pw-row">
          <select
            aria-label="Report template"
            value={layout}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">No template</option>
            {templates.map(([name], i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <button
            onClick={() =>
              commit(
                layout ? template(Number(layout), meta.Language) : null,
                [],
                false,
                { metadata: meta },
              )
            }
          >
            {layout ? "Insert headings and save metadata" : "Save metadata"}
          </button>
        </div>
      </details>
      <details>
        <summary>Citation manager</summary>
        <p>
          Select sources, claims or annotations below. Insert at the end of the
          current selection. Rebuild after moving or deleting citations. The
          generated bibliography is replaced on rebuild.
        </p>
        <input
          aria-label="Citation locator"
          placeholder="Page or section"
          maxLength={150}
          value={locator}
          onChange={(e) => locate(e.target.value)}
        />
        <button disabled={!selected.length} onClick={() => cite(true)}>
          Cite selection
        </button>
        <button onClick={() => cite(false)}>Check &amp; renumber</button>
      </details>
    </>
  );
}
