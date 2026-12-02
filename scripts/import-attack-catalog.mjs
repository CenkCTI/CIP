import { createHash } from "node:crypto";
import { readFile, stat, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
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
const catalog = buildEnterpriseCatalog(JSON.parse(raw.toString("utf8")));
const license = await readFile(new URL("../data/attack/MITRE-LICENSE.txt", import.meta.url), "utf8");
const artifact = { release: { version, sourceUrl, upstreamCommit, upstreamBlob, retrievalDate, datasetSha256, importerSchemaVersion, license }, ...catalog };
const output = new URL("../data/attack/enterprise-20.1.json", import.meta.url);
await mkdir(new URL("../data/attack/", import.meta.url), { recursive: true });
const content = JSON.stringify(artifact) + "\n";
try {
  await writeFile(output, content, { flag: "wx" });
} catch (error) {
  if (error.code !== "EEXIST" || await readFile(output,"utf8") !== content) throw error;
}
const artifactSha256 = createHash("sha256").update(content).digest("hex");
verifyCatalogArtifact(Buffer.from(content), artifactSha256);
const digestOutput = new URL(output.href + ".sha256");
try {
  await writeFile(digestOutput, artifactSha256 + "\n", { flag: "wx" });
} catch (error) {
  if (error.code !== "EEXIST" || await readFile(digestOutput, "utf8") !== artifactSha256 + "\n") throw error;
}
console.log(JSON.stringify({ output: fileURLToPath(output), datasetSha256, artifactSha256, ...catalog.statistics }));
