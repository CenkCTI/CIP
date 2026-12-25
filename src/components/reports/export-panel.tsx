"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/react";
import {
  createCheckedReportVersion,
  readReportBasis,
} from "@/app/projects/[id]/reports/provenance-actions";
import {
  extractAssessment,
  sourceMatches,
  plain,
} from "@/lib/reports/export-document";
import {
  type Production,
  type Material,
  keyOf,
} from "@/lib/reports/production";
import { PdfAppearancePicker } from "./report-pdf-export-link";
import type { DocumentModel } from "@/lib/reports/dissemination";
import { Node } from "./dissemination-preview";

type State = Production & {
  versionNumber: number;
  catalog?: Material[] | null;
};
type Target = { versionId: string } | { revision: number; production: number };
type Review = { model: DocumentModel; digest: string; target: Target };
const button = "rounded border border-slate-600 px-3 py-2 disabled:opacity-50";
const primary = button + " bg-cyan-400 text-slate-950 font-semibold";
const conflict =
  "The draft, sources or version changed. Reload and review before continuing.";
async function response(url: string, options?: RequestInit) {
  const r = await fetch(url, { cache: "no-store", ...options });
  if (!r.ok || r.redirected)
    throw Error(
      (await r.json().catch(() => null))?.error ||
        "Export unavailable. Check your connection and retry.",
    );
  return r;
}
export function ExportPanel({
  projectId,
  reportId,
  active,
  title,
  content,
  versions,
  publishedId,
  flush,
  revision,
  status,
}: {
  projectId: string;
  reportId: string;
  active: boolean;
  title: string;
  content: JSONContent;
  versions: Record<string, unknown>[];
  publishedId: string;
  flush: () => Promise<boolean>;
  revision: () => number;
  status: string;
}) {
  const router = useRouter();
  const base = "/api/projects/" + projectId + "/reports/" + reportId;
  const [format, setFormat] = useState("pdf"),
    [appearance, setAppearance] = useState("original"),
    [profile, setProfile] = useState("internal"),
    [note, setNote] = useState(""),
    [older, setOlder] = useState("");
  const [state, setState] = useState<State | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [review, setReview] = useState<Review | null>(null),
    [confirmed, confirm] = useState(false);
  const [retry, setRetry] = useState<Target | null>(null),
    [receipt, setReceipt] = useState<{
      versionId: string;
      versionNumber: number;
    } | null>(null);
  const lock = useRef(false),
    latest = useRef(content);
  useEffect(() => {
    latest.current = content;
  }, [content]);
  const hasCodes = active && /\bSRC-\d+/i.test(plain(content));
  const [load, setLoad] = useState(0);
  useEffect(() => {
    if (!active) return;
    const ctl = new AbortController();
    response(
      base + "/production?state=1" + (hasCodes ? "&resolveSources=1" : ""),
      { signal: ctl.signal },
    )
      .then((r) => r.json())
      .then((data) => {
        if (!ctl.signal.aborted) setState(data);
      })
      .catch(() => {
        if (!ctl.signal.aborted)
          setMessage("Cannot verify report data. Retry loading.");
      });
    return () => {
      ctl.abort();
      setState(null);
    };
  }, [active, base, hasCodes, load]);
  if (!active) return null;
  const { fields, missing } = extractAssessment(content, state?.metadata, note);
  const pins = state?.pins ?? {};
  const pinned = Object.values(pins).filter((x) => x.kind === "SOURCE");
  const { matched, unresolved } = sourceMatches(
    content,
    state?.catalog ?? pinned,
  );
  const links = [...new Set(matched.values())].filter((x) => !pins[keyOf(x)]);
  const linkLabels = (item: Material) =>
    [...matched]
      .filter(([, source]) => source.id === item.id)
      .map(([code]) => code)
      .join(", ");
  const latestVersion = receipt?.versionNumber ?? versions[0]?.version_number;
  const currentVersion =
    publishedId && versions.find((v) => v.id === publishedId)?.version_number;
  function reset() {
    setReview(null);
    confirm(false);
    setRetry(null);
    setMessage("");
  }
  async function download(target: Target, digest?: string) {
    const q = new URLSearchParams({ profile, appearance });
    if ("versionId" in target) q.set("versionId", target.versionId);
    else {
      q.set("revision", String(target.revision));
      q.set("production", String(target.production));
    }
    const endpoint = base + "/export/" + format + "?";
    setRetry(target);
    if (profile === "external" && !digest) {
      q.set("preview", "1");
      const data = await (await response(endpoint + q)).json();
      setReview({ ...data, target });
      return;
    }
    if (digest) {
      q.set("reviewed", digest);
      q.set("confirm", "yes");
    }
    const r = await response(endpoint + q);
    const filename = r.headers
      .get("content-disposition")
      ?.match(/filename="([^"]+)"/i)?.[1];
    if (!filename) throw Error("No file returned. Retry the download.");
    const blob = await r.blob();
    if (!blob.size) throw Error("Empty file returned.");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    reset();
    setMessage("Download started.");
  }
  async function run(
    action:
      "current" | "create" | "both" | "old" | "retry" | "external" | "link",
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (action === "external" && review && confirmed) {
        await download(review.target, review.digest);
        return;
      }
      if (action === "retry" && retry) {
        reset();
        await download(retry);
        return;
      }
      reset();
      if (action === "old" && older) {
        await download({ versionId: older });
        return;
      }
      if (!["current", "create", "both", "link"].includes(action)) return;
      if (!state || !(await flush()))
        throw Error(
          "Save failed. Resolve the draft conflict before exporting.",
        );
      if (latest.current !== content) throw Error(conflict);
      const draft = revision();
      if (action === "current") {
        await download({ revision: draft, production: state.revision });
        return;
      }
      const scope = { projectId, reportId };
      const check = await readReportBasis(scope);
      if (
        !check.ok ||
        check.basis.draft !== draft ||
        check.basis.generation !== state.generation ||
        check.basis.versionNumber !== state.versionNumber ||
        revision() !== draft ||
        latest.current !== content
      )
        throw Error(conflict);
      if (action === "link") {
        const selection = links
          .slice(0, 25)
          .map(({ kind, id, token }) => ({ kind, id, token }));
        await response(base + "/production", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            draft,
            generation: state.generation,
            revision: state.revision,
            link: true,
            document: null,
            selection,
          }),
        });
        setState(null);
        setLoad((n) => n + 1);
        setMessage("Sources linked to the draft.");
        router.refresh();
        return;
      }
      const result = await createCheckedReportVersion({
        ...scope,
        draft,
        generation: state.generation,
        versionNumber: state.versionNumber,
        fields,
      });
      if (!result.ok)
        throw Error(
          result.error === "RELOAD_REQUIRED"
            ? conflict
            : result.error === "PROVENANCE_UNAVAILABLE"
              ? "Version services unavailable. Check the report migrations."
              : "Version could not be saved. Check report size and permissions.",
        );
      setReceipt(result);
      setState({ ...state, versionNumber: result.versionNumber });
      setNote("");
      router.refresh();
      if (action === "both") await download({ versionId: result.versionId });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to export.");
      setReview(null);
      confirm(false);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="card mt-4 space-y-3 text-sm" aria-busy={busy}>
      <h2 className="text-xl font-semibold">Export</h2>
      <p className="break-words">
        {title} · {status} {state?.metadata.TLP}
      </p>
      <p>
        {latestVersion
          ? "Latest v" + String(latestVersion)
          : "No saved version"}{" "}
        ·{" "}
        {currentVersion
          ? "Published v" + String(currentVersion)
          : "Unpublished"}
      </p>
      <fieldset disabled={busy} className="grid gap-3 min-w-0">
        <label>
          File format
          <select
            className="field"
            value={format}
            onChange={(e) => {
              reset();
              setFormat(e.target.value);
            }}
          >
            {Object.entries({
              pdf: "PDF",
              docx: "DOCX",
              html: "HTML",
              md: "Markdown",
            }).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        {state && links.length > 0 && (
          <div className="max-h-40 overflow-auto break-words">
            {links.slice(0, 25).map((x) => (
              <p key={x.id}>
                {linkLabels(x)} · {x.title}
              </p>
            ))}
            <button className={button} onClick={() => run("link")}>
              Link matched sources ({Math.min(25, links.length)})
            </button>
          </div>
        )}
        {state && unresolved.length > 0 && (
          <p className="max-h-24 overflow-auto text-amber-200">
            Unlinked or ambiguous · {unresolved.join(", ")}. Check Sources
            before sharing.
          </p>
        )}

        <button
          className={button}
          disabled={!state}
          onClick={() => run("current")}
        >
          Download current draft
        </button>
        <button
          className={button}
          disabled={!state}
          onClick={() => run("create")}
        >
          Create version
        </button>
        <button
          className={primary}
          disabled={!state}
          onClick={() => run("both")}
        >
          Create version &amp; download {format.toUpperCase()}
        </button>
        {state && missing.length > 0 && (
          <details>
            <summary className="text-amber-200 cursor-pointer">
              {missing.length} sections not detected
            </summary>
            <p>{missing.join(", ")}. You can edit these in the report.</p>
          </details>
        )}
        <p>
          Changes are saved automatically. Publishing requires approval under
          Review.
        </p>
        {receipt && <strong>Version {receipt.versionNumber} saved.</strong>}
        {retry && !review && (
          <button className={button} onClick={() => run("retry")}>
            Retry download
          </button>
        )}
        <details>
          <summary className="cursor-pointer">Advanced options</summary>
          <div className="grid gap-2 mt-2">
            <label>
              Profile
              <select
                className="field"
                value={profile}
                onChange={(e) => {
                  reset();
                  setProfile(e.target.value);
                }}
              >
                <option value="internal">Internal</option>
                <option value="external">External · review required</option>
              </select>
            </label>
            {format === "pdf" && (
              <PdfAppearancePicker
                value={appearance}
                onChange={setAppearance}
              />
            )}
            <label>
              Change summary
              <input
                className="field"
                maxLength={2000}
                placeholder="Optional"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <label>
              Saved version
              <select
                className="field"
                value={older}
                onChange={(e) => {
                  reset();
                  setOlder(e.target.value);
                }}
              >
                <option value="">Select version</option>
                {versions.map((v) => (
                  <option key={String(v.id)} value={String(v.id)}>
                    v{String(v.version_number)} · {String(v.version_status)}{" "}
                    {publishedId === v.id ? "· Authoritative" : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={!older}
              className={button}
              onClick={() => run("old")}
            >
              Download selected version
            </button>
          </div>
        </details>
        {review && (
          <div className="space-y-2">
            <h3>External preview · {review.model.title}</h3>
            <p>
              {review.model.type} · {review.model.status}
            </p>
            <p>{review.model.warnings.join(" ")}</p>
            <div className="max-h-96 overflow-auto break-words">
              {Object.entries(review.model.metadata).map(([k, v]) => (
                <p key={k}>
                  {k} · {v}
                </p>
              ))}
              <Node node={review.model.content} />
            </div>
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />{" "}
              I reviewed the current text for sensitive information.
            </label>
            <button
              className={primary}
              disabled={!confirmed}
              onClick={() => run("external")}
            >
              Download reviewed file
            </button>
          </div>
        )}
      </fieldset>
      <p role="status">
        {busy ? "Preparing…" : message || (!state ? "Loading report…" : "")}
      </p>
      {!state && message && (
        <button
          className={button}
          onClick={() => {
            setMessage("");
            setLoad((n) => n + 1);
          }}
        >
          Retry loading
        </button>
      )}
    </section>
  );
}
