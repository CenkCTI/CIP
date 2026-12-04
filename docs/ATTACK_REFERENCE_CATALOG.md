# ATT&CK reference catalog — PREVIEW-4A

## Verified release

Enterprise ATT&CK v20.1, published 2026-11-05; retrieved 2026-12-02 by isolated GitHub Actions validation.
- Official source: https://github.com/mitre-attack/attack-stix-data/releases/tag/v20.1
- Upstream commit: `f59b03ecf828579d5f9e93683ce25b7e2e5fd9d7`
- Upstream Git blob: `4acfc94abd56693ca590ccab493c087deaa7cfb5`
- Original bytes: 55,277,605
- Dataset SHA-256: `539a843a7b53ed9749740b2123dddae3726b1a4831841c32aca740b011b910b5`
- Generated uncompressed artifact SHA-256: `76ae2da5dbc9da3a93fc410e909ccd7df7490abdbfcd48f7dcf96afd9579c214`
- Importer schema: 1. License and copyright: `data/attack/MITRE-LICENSE.txt`.
- 15 tactics, 867 unique technique records (including 497 sub-techniques), 149 revoked, 12 deprecated. These status counts describe catalog objects, not attacks. 16 historical sub-techniques lack an active parent relationship; retained without guessing a parent.

## Offline installation and use

The repository includes the verified compact gzip artifact `data/attack/enterprise-20.1.json.gz` and SHA-256 sidecar `enterprise-20.1.json.sha256`. The digest covers uncompressed JSON. The server-only loader at `src/lib/attack/catalog/server.ts` loads a fixed local directory, bounds decompression, validates checksum, release and relationships, and caches the result for the process. Restart after a deliberate installation. Missing/corrupt data is CATALOG_UNAVAILABLE, not UNKNOWN_ID. The reference catalog contains public taxonomy only; no project data. No normal startup/build network fetch is required. Future routes that use this loader must explicitly trace the data/attack artifacts into any standalone/serverless deployment bundle.

Lookup normalizes ATT&CK IDs, distinguishes active, revoked, deprecated, unknown and invalid. Search supports ID/name/parent, tactic, platform, historical/active and bounded pagination. Legacy resolver preserves analyst text and identity; historical catalogs may be supplied only when separately verified. No legacy record is rewritten.

## Explicit maintenance import

Use a clean scratch directory containing the importer scripts and MITRE license, or a new release-specific output location. The existing versioned file is not overwritten.

```sh
curl --fail --location --output /tmp/enterprise-attack-20.1.json https://raw.githubusercontent.com/mitre-attack/attack-stix-data/f59b03ecf828579d5f9e93683ce25b7e2e5fd9d7/enterprise-attack/enterprise-attack-20.1.json
node scripts/import-attack-catalog.mjs /tmp/enterprise-attack-20.1.json YYYY-MM-DD
npm test -- scripts/attack-catalog-core.test.mjs scripts/attack-catalog-artifact.test.mjs
```

Record actual retrieval date. The importer validates pinned byte length, Git blob identity and SHA-256 before building, and refuses conflicting replacement. It generates JSON, gzip and checksum from a single source. The validation workflow reimports in a disposable directory, checks deterministic output and compares installed taxonomy (ignoring retrieval date only). CI run 46859741973 passed the targeted tests, full official import and offline installed loader smoke check. The temporary public-data transfer step was removed after the exact generated gzip blob was attached to the branch.

Catalog-only functionality is implemented. Standard mapping UI, atomic database validation, private project legacy display and broader end-to-end acceptance remain in their designated later slices. No normal user can mutate taxonomy through this code; no catalog write endpoint exists.
