"use client";
import { useState } from "react";
import {
  readQuality,
  recordQuality,
  publishQuality,
  type Quality,
} from "@/app/projects/[id]/reports/quality-actions";
export function QualityReview({
  project,
  report,
  version,
}: {
  project: string;
  report: string;
  version: string;
}) {
  const [quality, setQuality] = useState<Quality | null>(null);
  const [accepted, setAccepted] = useState<string[]>([]),
    [reason, setReason] = useState("");
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const scope = { project, report, version };
  async function load() {
    setBusy(true);
    setMessage("");
    setAccepted([]);
    setQuality(null);
    try {
      const res = await readQuality(scope);
      if (res.ok) setQuality(res.quality);
      else setMessage(res.error);
    } catch {
      setMessage("Unable to load review.");
    } finally {
      setBusy(false);
    }
  }
  async function decide(decision: "APPROVE" | "REQUEST_CHANGES") {
    if (!quality) return;
    setBusy(true);
    try {
      const res = await recordQuality({
        ...scope,
        fingerprint: quality.fingerprint,
        decision,
        accepted,
        reason,
      });
      if (res.ok) {
        setQuality(res.quality);
        setMessage("Review recorded.");
      } else setMessage(res.error);
    } catch {
      setMessage("Review failed.");
    } finally {
      setBusy(false);
    }
  }
  async function issue() {
    if (!quality || !confirm("Publish this reviewed version?")) return;
    setBusy(true);
    try {
      const res = await publishQuality({
        ...scope,
        fingerprint: quality.fingerprint,
      });
      if (res.ok) {
        setMessage("Published.");
        setQuality(null);
      } else setMessage(res.error);
    } catch {
      setMessage("Publication failed.");
    } finally {
      setBusy(false);
    }
  }
  const required =
    quality?.findings.filter((f) => f.severity === "REVIEW") ?? [];
  const blocked = quality?.findings.some((f) => f.severity === "BLOCK") ?? true;
  return (
    <section className="card">
      <h3>Version quality review</h3>
      <button disabled={busy} onClick={load}>
        Run checks
      </button>
      {quality && (
        <fieldset disabled={busy}>
          {quality.findings.length === 0 && <p>No findings.</p>}
          {quality.findings.map((f) => (
            <div key={f.id}>
              <strong>
                {f.severity} · {f.category}
              </strong>
              {f.severity === "REVIEW" ? (
                <label>
                  <input
                    type="checkbox"
                    checked={accepted.includes(f.id)}
                    onChange={(e) =>
                      setAccepted(
                        e.target.checked
                          ? [...accepted, f.id]
                          : accepted.filter((id) => id !== f.id),
                      )
                    }
                  />{" "}
                  {f.message}
                </label>
              ) : (
                <p>{f.message}</p>
              )}
            </div>
          ))}
          {quality.review && (
            <p>
              Last decision · {quality.review.decision} ·{" "}
              {quality.review.rationale}
            </p>
          )}
          {quality.status === "SAVED" && (
            <>
              <label>
                Review rationale
                <textarea
                  className="field"
                  maxLength={2000}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button
                disabled={
                  !reason.trim() ||
                  blocked ||
                  required.some((f) => !accepted.includes(f.id))
                }
                onClick={() => decide("APPROVE")}
              >
                Approve version
              </button>
              <button
                disabled={!reason.trim()}
                onClick={() => decide("REQUEST_CHANGES")}
              >
                Request changes
              </button>
              <button
                disabled={
                  quality.review?.decision !== "APPROVE" ||
                  quality.review.fingerprint !== quality.fingerprint
                }
                onClick={issue}
              >
                Publish reviewed version
              </button>
            </>
          )}
        </fieldset>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
