"use client";
import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { preflightReportDoc } from "@/lib/reports/schema";

type Row = Record<string, unknown>;

export function ReportNavigator({
  editor,
  files,
  current,
  go,
  preview,
  close,
}: {
  editor: Editor | null;
  files: Row[] | null;
  current: string;
  go: (id: string) => void;
  preview: boolean;
  close: () => void;
}) {
  const [done, setDone] = useState<Set<object>>(() => new Set());
  const [section, setSection] = useState("");
  const [level, setLevel] = useState(2);
  const [error, setError] = useState("");
  const outline: { pos: number; title: string; level: number; node: object }[] =
    [];
  editor?.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading")
      outline.push({
        pos,
        title: node.textContent || "Untitled section",
        level: Number(node.attrs.level),
        node,
      });
  });
  function jump(pos: number) {
    close();
    requestAnimationFrame(() => {
      if (!editor || editor.isDestroyed) return;
      if (!preview) editor.commands.setTextSelection(pos + 1);
      const element = editor.view.nodeDOM(pos);
      if (element instanceof HTMLElement)
        element.scrollIntoView({ block: "center" });
      if (!preview) editor.view.focus();
    });
  }
  function add() {
    if (!editor || preview || !section.trim()) return;
    const blocks = [
      {
        type: "heading",
        attrs: { level },
        content: [{ type: "text", text: section.trim() }],
      },
      { type: "paragraph" },
    ];
    const doc = editor.getJSON();
    const check = preflightReportDoc({
      ...doc,
      content: [...(doc.content ?? []), ...blocks],
    });
    if (!check.ok) {
      setError(check.message);
      return;
    }
    if (
      !editor
        .chain()
        .focus("end")
        .insertContentAt(editor.state.doc.content.size, blocks)
        .scrollIntoView()
        .run()
    ) {
      setError("Unable to append this section.");
      return;
    }
    setSection("");
    setError("");
    close();
  }
  return (
    <>
      <h2>Report navigator</h2>
      <label>
        Report files
        <select
          aria-label="Report files"
          className="field"
          disabled={!files}
          value={current}
          onChange={(event) => go(event.target.value)}
        >
          <option value={current}>Current report</option>
          {files
            ?.filter((f) => f.id !== current)
            .map((f) => (
              <option key={String(f.id)} value={String(f.id)}>
                {String(f.title)}
              </option>
            ))}
        </select>
      </label>
      {!files && <p role="status">Report list unavailable.</p>}
      {files?.length === 100 && (
        <p>Latest 100 shown. Open Reports for all files.</p>
      )}
      <h3>Outline · {outline.length}</h3>
      {outline.length === 0 && <p>Add an H1, H2 or H3 to build the outline.</p>}
      <ol>
        {outline.map(({ title, level, pos, node }) => (
          <li
            key={pos}
            style={{ paddingInlineStart: (level - 1) * 10 }}
            className="pw-entry"
          >
            <input
              type="checkbox"
              aria-label={"Mark complete: " + title}
              checked={done.has(node)}
              onChange={() =>
                setDone((old) => {
                  const next = new Set(
                    outline.map((x) => x.node).filter((n) => old.has(n)),
                  );
                  if (next.has(node)) next.delete(node);
                  else next.add(node);
                  return next;
                })
              }
            />
            <button onClick={() => jump(pos)}>
              <small>H{level}</small> {title}
            </button>
          </li>
        ))}
      </ol>
      <p>Manual checks last until this report closes or a heading changes.</p>
      {!preview && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <h3>New section</h3>
          <div className="flex gap-1">
            <select
              aria-label="Heading level"
              value={level}
              onChange={(e) => setLevel(Number(e.target.value))}
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  H{n}
                </option>
              ))}
            </select>
            <input
              aria-label="Section title"
              maxLength={160}
              className="field min-w-0"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              placeholder="Section title"
            />
          </div>
          <button disabled={!section.trim() || !editor} className="pw-control">
            + Append section
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </>
  );
}
