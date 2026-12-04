import { createHash } from "node:crypto";
import { readFile, stat, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { buildEnterpriseCatalog } from "./attack-catalog-core.mjs";

import { enterpriseRelease } from "./attack-catalog-release.mjs";
import { verifyCatalogArtifact } from "./attack-catalog-artifact.mjs";
const { version, upstreamCommit, upstreamBlob, expectedBytes, sourceUrl, importerSchemaVersion } = enterpriseRelease;
const [input, retrievalDate, ...extra] = process.argv.slice(2);
if (!input || !retrievalDate || extra.length || !/^\d{4}-\d{2}-\d{2}$/.test(retrievalDate) || !Number.isFinite(Date.parse(retrievalDate)) || new Date(retrievalDate).toISOString().slice(0,10) !== retrievalDate) {
  throw new Error("Usage: node scripts/import-attack-catalog.mjs <official-local-bundle> <YYYY-MM-DD retrieval date>");
}
const info = await stat(input);
if (!info.isFile() || info.size !== expectedBytes) throw new Error("Unexpected pinned dataset file size");
const raw = await readFile(input);
if (raw.length !== expectedBytes) throw new Error("Dataset size changed");
const sha1 = createHash("sha1").update("blob " + raw.length + "\0").update(raw).digest("hex");
if (sha1 !== upstreamBlob) throw new Error("Pinned upstream Git blob identity mismatch");
const datasetSha256 = createHash("sha256").update(raw).digest("hex");
if (datasetSha256 !== enterpriseRelease.datasetSha256) throw new Error("Pinned dataset SHA-256 mismatch");
const catalog = buildEnterpriseCatalog(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)));
const license = await readFile(new URL("../data/attack/MITRE-LICENSE.txt", import.meta.url), "utf8");
const artifact = { release: { version, sourceUrl, upstreamCommit, upstreamBlob, retrievalDate, datasetSha256, importerSchemaVersion, license }, ...catalog };
const output = new URL("../data/attack/enterprise-20.1.json", import.meta.url);
await mkdir(new URL("../data/attack/", import.meta.url), { recursive: true });
const content = JSON.stringify(artifact) + "\n";
const artifactSha256 = createHash("sha256").update(content).digest("hex");
verifyCatalogArtifact(Buffer.from(content), artifactSha256);
async function writeImmutable(path, value) {
  const bytes = Buffer.from(value);
  try {
    await writeFile(path, bytes, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST" || !(await readFile(path)).equals(bytes)) throw error;
  }
}
await writeImmutable(output, content);
await writeImmutable(new URL(output.href + ".sha256"), artifactSha256 + "\n");
await writeImmutable(new URL(output.href + ".gz"), gzipSync(Buffer.from(content), { level: 9 }));
console.log(JSON.stringify({ output: fileURLToPath(output), datasetSha256, artifactSha256, ...catalog.statistics }));
