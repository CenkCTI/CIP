# ATT&CK reference catalog — partial foundation
Pinned official release: [Enterprise ATT&CK v20.1](https://github.com/mitre-attack/attack-stix-data/releases/tag/v20.1), published 2026-11-05. Upstream commit `f59b03ecf828579d5f9e93683ce25b7e2e5fd9d7`, Git blob `4acfc94abd56693ca590ccab493c087deaa7cfb5`, byte length 55,277,605. License: `data/attack/MITRE-LICENSE.txt`.

Obtain the exact local file from the pinned source:
```sh
curl --fail --location --output /tmp/enterprise-attack-20.1.json https://raw.githubusercontent.com/mitre-attack/attack-stix-data/f59b03ecf828579d5f9e93683ce25b7e2e5fd9d7/enterprise-attack/enterprise-attack-20.1.json
node scripts/import-attack-catalog.mjs /tmp/enterprise-attack-20.1.json YYYY-MM-DD
npm test -- scripts/attack-catalog-core.test.mjs
```
Replace YYYY-MM-DD with the actual retrieval date. The importer validates the pinned Git object bytes, computes a SHA-256, resolves tactic and parent relationships, retains historic statuses, and refuses conflicting replacement of the versioned artifact. No network access is required by the importer. No application route loads the catalog yet. The fixture checks are synthetic, not evidence that the official v20.1 dataset imports successfully. The connector rejected full bundle retrieval; full dataset validation, official data SHA-256, runtime integration and database authority are pending. Historical sub-techniques lacking an active relationship are counted explicitly. Unknown historical tactic references fail closed until the real release is inspected.
