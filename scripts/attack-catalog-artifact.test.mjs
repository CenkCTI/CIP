// @vitest-environment node
import { test, expect } from "vitest";
import { createHash } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { readInstalledCatalog, verifyCatalogArtifact, resolveLegacyTechnique } from "./attack-catalog-artifact.mjs";
import { enterpriseRelease } from "./attack-catalog-release.mjs";

// Deliberately non-production fixture pin and taxonomy.
const pin = { ...enterpriseRelease, version: "fixture", datasetSha256: "a".repeat(64) };
const fixture = {
  release: { ...pin, datasetSha256: "a".repeat(64), license: "Synthetic fixture only", retrievalDate: "2026-01-01" },
  domain: "enterprise-attack",
  tactics: [{ attackId: "TA9999", position: 0 }],
  techniques: [{ attackId: "T9998", name: "Synthetic technique", description: "", officialUrl: "https://attack.mitre.org/techniques/T9998/", revoked: false, deprecated: false, isSubtechnique: false, parentAttackId: null, platforms: ["Linux"], tacticIds: ["TA9999"] }],
};
const encode = value => Buffer.from(JSON.stringify(value));
const digest = value => createHash("sha256").update(value).digest("hex");

test("verifies checksum and exact release identity", () => {
  const bytes = encode(fixture);
  expect(verifyCatalogArtifact(bytes, digest(bytes), pin)).toEqual(fixture);
  expect(() => verifyCatalogArtifact(bytes, "0".repeat(64), pin)).toThrow("checksum");
  expect(() => verifyCatalogArtifact(bytes, digest(bytes))).toThrow("release");
});

test("rejects malformed parent and invalid tactic membership even with matching checksum", () => {
  for (const patch of [{ parentAttackId: "T9997" }, { tacticIds: ["TA9998"] }]) {
    const bytes = encode({ ...fixture, techniques: [{ ...fixture.techniques[0], ...patch }] });
    expect(() => verifyCatalogArtifact(bytes, digest(bytes), pin)).toThrow();
  }
});

test("offline installed catalog, missing catalog and corrupt artifact", async () => {
  const dir = await mkdtemp(join(tmpdir(), "attack-catalog-fixture-"));
  try {
    expect((await readInstalledCatalog(dir, pin)).status).toBe("CATALOG_UNAVAILABLE");
    const bytes = encode(fixture);
    const path = join(dir, "enterprise-fixture.json");
    await writeFile(path, bytes);
    await writeFile(path + ".sha256", digest(bytes) + "\n");
    expect((await readInstalledCatalog(dir, pin)).status).toBe("AVAILABLE");
    expect((await readInstalledCatalog(dir)).status).toBe("CATALOG_UNAVAILABLE");
    await writeFile(path + ".gz", gzipSync(bytes));
    await rm(path);
    expect((await readInstalledCatalog(dir, pin)).status).toBe("AVAILABLE");
    await writeFile(path + ".gz", gzipSync(Buffer.concat([bytes, Buffer.from(" ")])));
    expect((await readInstalledCatalog(dir, pin)).status).toBe("CATALOG_UNAVAILABLE");
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("legacy status is non-destructive and historical references are explicit", () => {
  expect(resolveLegacyTechnique(null, "T9998").status).toBe("CATALOG_UNAVAILABLE");
  expect(resolveLegacyTechnique(fixture, "old custom ID").status).toBe("LEGACY_UNVERIFIED");
  expect(resolveLegacyTechnique(fixture, "T9997").status).toBe("UNKNOWN_ID");
  expect(resolveLegacyTechnique(fixture, "T9998").status).toBe("CATALOG_MATCHED");
  const historic = { ...fixture, release: { version: "older-fixture" }, techniques: [{ ...fixture.techniques[0], attackId: "T9997" }] };
  expect(resolveLegacyTechnique(fixture, "T9997", [historic])).toMatchObject({ status: "HISTORICAL_CATALOG_MATCH", releaseVersion: "older-fixture" });
});
