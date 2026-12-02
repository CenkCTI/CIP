import "server-only";
import { join } from "node:path";
import { readInstalledCatalog, lookupTechnique, searchTechniques, resolveLegacyTechnique } from "../../../../scripts/attack-catalog-artifact.mjs";

// A fixed local directory, never a request-supplied path or URL.
// Install the verified artifact before starting the application.
let installed: ReturnType<typeof readInstalledCatalog> | undefined;
export function getEnterpriseCatalog() {
  installed ??= readInstalledCatalog(join(process.cwd(), "data", "attack"));
  return installed;
}

export { lookupTechnique, searchTechniques, resolveLegacyTechnique };
