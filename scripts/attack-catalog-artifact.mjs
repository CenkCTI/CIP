import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { enterpriseRelease } from "./attack-catalog-release.mjs";
import { lookupTechnique, searchTechniques } from "./attack-catalog-core.mjs";

const MAX_ARTIFACT_BYTES = 16 * 1024 * 1024;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const idPattern = /^T\d{4}(?:\.\d{3})?$/;
const digestPattern = /^[a-f0-9]{64}$/;

// The sidecar detects corruption, not malicious modifications to both files.
// Authenticity is established during import by the pinned upstream Git blob.
export function verifyCatalogArtifact(bytes, checksum, expected = enterpriseRelease) {
  if (bytes.length > MAX_ARTIFACT_BYTES || !digestPattern.test(checksum) || sha256(bytes) !== checksum) {
    throw new Error("Catalog checksum mismatch");
  }
  const catalog = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  const release = catalog?.release;
  if (!release || !["version", "upstreamCommit", "upstreamBlob", "sourceUrl", "importerSchemaVersion"].every(key => release[key] === expected[key]) ||
      release.datasetSha256 !== expected.datasetSha256 || !digestPattern.test(release.datasetSha256 ?? "") || typeof release.license !== "string" || !release.license.trim() ||
      typeof release.retrievalDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(release.retrievalDate) ||
      !Number.isFinite(Date.parse(release.retrievalDate)) || new Date(release.retrievalDate).toISOString().slice(0, 10) !== release.retrievalDate ||
      catalog.domain !== "enterprise-attack" || !Array.isArray(catalog.tactics) || !catalog.tactics.length ||
      !Array.isArray(catalog.techniques) || !catalog.techniques.length) {
    throw new Error("Catalog release or schema mismatch");
  }
  const tacticIds = new Set();
  for (const [position, tactic] of catalog.tactics.entries()) {
    if (!/^TA\d{4}$/.test(tactic.attackId) || tacticIds.has(tactic.attackId) || tactic.position !== position) throw new Error("Invalid tactic identity");
    tacticIds.add(tactic.attackId);
  }
  const techniques = new Map();
  let previous = "";
  for (const technique of catalog.techniques) {
    if (!idPattern.test(technique.attackId) || technique.attackId <= previous ||
        typeof technique.name !== "string" || !technique.name.trim() ||
        typeof technique.description !== "string" || typeof technique.revoked !== "boolean" ||
        typeof technique.deprecated !== "boolean" || typeof technique.isSubtechnique !== "boolean" ||
        technique.isSubtechnique !== technique.attackId.includes(".") ||
        technique.officialUrl?.replace(/\/$/, "") !== "https://attack.mitre.org/techniques/" + technique.attackId.replace(".", "/") ||
        !Array.isArray(technique.platforms) || !technique.platforms.every(p => typeof p === "string" && p.trim()) ||
        !Array.isArray(technique.tacticIds) || new Set(technique.tacticIds).size !== technique.tacticIds.length ||
        !technique.tacticIds.every(id => tacticIds.has(id)) ||
        (!technique.revoked && !technique.deprecated && !technique.tacticIds.length)) throw new Error("Invalid technique identity");
    previous = technique.attackId;
    techniques.set(technique.attackId, technique);
  }
  for (const technique of catalog.techniques) {
    if (technique.parentAttackId !== null) {
      const parent = techniques.get(technique.parentAttackId);
      if (!technique.isSubtechnique || !parent || parent.isSubtechnique) throw new Error("Invalid catalog parent");
    } else if (technique.isSubtechnique && !technique.revoked && !technique.deprecated) {
      throw new Error("Missing active parent");
    }
  }
  return catalog;
}

export async function readInstalledCatalog(directory, expected = enterpriseRelease) {
  const name = "enterprise-" + expected.version + ".json";
  try {
    const path = join(directory, name);
    const digestPath = path + ".sha256";
    const digestInfo = await stat(digestPath);
    if (!digestInfo.isFile() || digestInfo.size > 128) throw new Error("Invalid catalog checksum file");
    const gzipPath = path + ".gz";
    const compressedInfo = await stat(gzipPath).catch(error => { if (error.code === "ENOENT") return null; throw error; });
    const dataPath = compressedInfo ? gzipPath : path;
    const info = compressedInfo ?? await stat(path);
    if (!info.isFile() || info.size > MAX_ARTIFACT_BYTES) throw new Error("Invalid catalog file");
    const [stored, digest] = await Promise.all([readFile(dataPath), readFile(digestPath, "utf8")]);
    const bytes = compressedInfo ? gunzipSync(stored, { maxOutputLength: MAX_ARTIFACT_BYTES }) : stored;
    const catalog = verifyCatalogArtifact(bytes, digest.trim(), expected);
    return { status: "AVAILABLE", catalog };
  } catch {
    // No false UNKNOWN_ID and no filesystem paths in user-facing failures.
    return { status: "CATALOG_UNAVAILABLE", catalog: null };
  }
}

// Legacy resolution is read-only. Unknown IDs and analyst-authored names or
// descriptions are never rewritten. Historical catalogs must be verified separately.
export function resolveLegacyTechnique(currentCatalog, input, historicalCatalogs = []) {
  if (!currentCatalog) return { status: "CATALOG_UNAVAILABLE", technique: null, releaseVersion: null };
  const result = lookupTechnique(currentCatalog, input);
  if (result.status === "INVALID_ID") return { status: "LEGACY_UNVERIFIED", technique: null, releaseVersion: null };
  if (result.status !== "UNKNOWN_ID") return { ...result, releaseVersion: currentCatalog.release.version };
  for (const historical of historicalCatalogs) {
    const match = lookupTechnique(historical, input);
    if (match.technique) return { status: "HISTORICAL_CATALOG_MATCH", technique: match.technique, releaseVersion: historical.release.version };
  }
  return { ...result, releaseVersion: null };
}

export { lookupTechnique, searchTechniques };
