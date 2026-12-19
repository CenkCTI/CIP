"use client";
import { useEffect, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/react";
import type { DocumentModel, Profile } from "@/lib/reports/dissemination";
import { FigureGallery } from "./figure-gallery";
import { REPORT_PDF_APPEARANCES } from "@/lib/reports/pdf-appearance";

function Node({ node }: { node: JSONContent }) {
  const children = node.content?.map((n, i) => <Node key={i} node={n} />);
  if (node.text) return <>{node.text}</>;
  switch (node.type) {
    case "heading":
      return node.attrs?.level === 1 ? (
        <h1>{children}</h1>
      ) : node.attrs?.level === 2 ? (
        <h2>{children}</h2>
      ) : (
        <h3>{children}</h3>
      );
    case "paragraph":
      return <p>{children}</p>;
    case "table":
      return (
        <table>
          <tbody>{children}</tbody>
        </table>
      );
    case "tableRow":
      return <tr>{children}</tr>;
    case "tableHeader":
      return <th>{children}</th>;
    case "tableCell":
      return <td>{children}</td>;
    case "bulletList":
      return <ul>{children}</ul>;
    case "orderedList":
      return <ol>{children}</ol>;
    case "listItem":
      return <li>{children}</li>;
    case "blockquote":
      return <blockquote>{children}</blockquote>;
    case "codeBlock":
      return <pre>{children}</pre>;
    case "hardBreak":
      return <br />;
    default:
      return <>{children}</>;
  }
}
export function DisseminationPreview({
  base,
  flush,
  versions = [],
}: {
  base: string;
  flush: () => Promise<boolean>;
  versions?: Record<string, unknown>[];
}) {
  const [open, setOpen] = useState(false),
    [profile, setProfile] = useState<Profile>("internal");
  const [appearance, setAppearance] = useState("original");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
    };
  }, [open]);
  const [result, setResult] = useState<{
    model: DocumentModel;
    digest: string;
  } | null>(null);
  const [confirmed, confirm] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [scope, setScope] = useState("draft"),
    [versionId, setVersionId] = useState("");
  function query() {
    const q = new URLSearchParams({ profile, appearance });
    if (scope === "authoritative") q.set("scope", "authoritative");
    if (scope === "version" && versionId) q.set("versionId", versionId);
    return q;
  }
  function reset() {
    setResult(null);
    confirm(false);
    setError("");
  }
  async function preview() {
    setBusy(true);
    reset();
    try {
      if (scope === "draft" && !(await flush()))
        throw Error("Resolve the draft save conflict first.");
      if (scope === "version" && !versionId) throw Error("Select a version.");
      const q = query();
      q.set("preview", "1");
      const res = await fetch(base + "/html?" + q, { cache: "no-store" });
      if (!res.ok) throw Error("Preview unavailable.");
      setResult(await res.json());
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  function href(format: string) {
    const q = query();
    if (profile === "external" && result) {
      q.set("reviewed", result.digest);
      q.set("confirm", "yes");
    }
    return base + "/" + format + "?" + q;
  }
  return (
    <>
      <button
        className="pw-control"
        onClick={() => {
          setOpen(true);
          reset();
        }}
      >
        Document preview &amp; export
      </button>
      {open && (
        <dialog
          ref={dialog}
          onCancel={() => setOpen(false)}
          className="production-dialog dissemination"
          role="dialog"
          aria-modal="true"
          aria-label="Document preview"
        >
          <div className="pw-row">
            <h2>Document preview</h2>
            <button onClick={() => setOpen(false)}>Close</button>
          </div>
          <div className="prod-fields">
            <label>
              Scope
              <select
                value={scope}
                onChange={(e) => {
                  setScope(e.target.value);
                  reset();
                }}
              >
                <option value="draft">Current draft</option>
                <option value="version">Selected version</option>
                <option value="authoritative">Authoritative</option>
              </select>
            </label>
            {scope === "version" && (
              <label>
                Version ID
                <select
                  value={versionId}
                  onChange={(e) => {
                    setVersionId(e.target.value);
                    reset();
                  }}
                >
                  <option value="">Select version</option>
                  {versions.map((v) => (
                    <option key={String(v.id)} value={String(v.id)}>
                      Version {String(v.version_number)} ·{" "}
                      {String(v.version_status)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Profile
              <select
                value={profile}
                onChange={(e) => {
                  setProfile(e.target.value as Profile);
                  reset();
                }}
              >
                <option value="internal">Internal</option>
                <option value="external">External</option>
              </select>
            </label>
            <label>
              PDF appearance
              <select
                value={appearance}
                onChange={(e) => {
                  setAppearance(e.target.value);
                  reset();
                }}
              >
                {REPORT_PDF_APPEARANCES.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button disabled={busy} onClick={preview}>
            Refresh preview
          </button>
          {error && <p role="alert">{error}</p>}
          {result && (
            <>
              <p>Approximate A4 layout. PDF pagination may differ.</p>
              {result.model.warnings.map((w) => (
                <p role="status" key={w}>
                  {w}
                </p>
              ))}
              <div className={"a4-preview " + appearance}>
                <h1>{result.model.title}</h1>
                {Object.entries(result.model.metadata)
                  .filter(([k, v]) => v && k !== "citationIndex")
                  .map(([k, v]) => (
                    <p key={k}>
                      {k} · {v}
                    </p>
                  ))}
                {Object.entries(result.model.assessment ?? {}).map(([label, value]) => (
                  <section key={label}><h2>{label}</h2><p>{value}</p></section>
                ))}
                <h2>Contents</h2>
                <Node node={result.model.content} />
                <FigureGallery
                  figures={result.model.figures.filter((f) => f.include)}
                />
                {result.model.references.map((r, i) => (
                  <p key={i}>{r}</p>
                ))}
              </div>
              {profile === "external" && (
                <label>
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => confirm(e.target.checked)}
                  />{" "}
                  I reviewed the current text for sensitive information.
                </label>
              )}
              <div className="pw-row">
                {["pdf", "docx", "html", "md"].map((f) =>
                  profile === "external" && !confirmed ? (
                    <button key={f} disabled>
                      {f.toUpperCase()}
                    </button>
                  ) : (
                    <a key={f} href={href(f)}>
                      Download {f.toUpperCase()}
                    </a>
                  ),
                )}
              </div>
            </>
          )}
        </dialog>
      )}
    </>
  );
}
