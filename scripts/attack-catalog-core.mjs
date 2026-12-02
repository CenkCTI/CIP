export function buildEnterpriseCatalog(bundle) {
  const fail = (message) => { throw new Error(`Invalid Enterprise STIX: ${message}`); };
  const requireText = (value, label) => {
    if (typeof value !== "string" || !value.trim()) fail(label);
    return value;
  };
  const list = (value, label) => {
    if (!Array.isArray(value)) fail(label);
    return value;
  };
  const sort = (values) => [...values].sort((a,b) => a < b ? -1 : a > b ? 1 : 0);
  const domain = "enterprise-attack";
  if (bundle?.type !== "bundle") fail("expected a STIX bundle");
  const objects = list(bundle.objects, "objects missing");
  if (objects.length > 200000) fail("object limit exceeded");
  const byId = new Map();
  for (const object of objects) {
    if (!object || typeof object !== "object" || Array.isArray(object)) fail("malformed object");
    const id = requireText(object.id, "missing STIX id");
    const type = requireText(object.type, "missing STIX type");
    if (!id.startsWith(`${type}--`) || !/^[a-z0-9-]+--[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) fail(`invalid STIX id ${id}`);
    if (byId.has(id)) fail(`duplicate STIX id ${id}`);
    byId.set(id, object);
  }
  const inDomain = (o) => Array.isArray(o.x_mitre_domains) && o.x_mitre_domains.includes(domain);
  const flags = (o) => {
    for (const key of ["revoked","x_mitre_deprecated"]) {
      if (o[key] !== undefined && typeof o[key] !== "boolean") fail(`invalid ${key} on ${o.id}`);
    }
    return {revoked:o.revoked === true, deprecated:o.x_mitre_deprecated === true};
  };
  const identity = (o, regex) => {
    const refs = list(o.external_references, `missing external references on ${o.id}`).filter(r => r?.source_name === "mitre-attack" && typeof r.external_id === "string");
    if (refs.length !== 1 || !regex.test(refs[0].external_id)) fail(`invalid ATT&CK identity on ${o.id}`);
    const ref = refs[0];
    const officialUrl = requireText(ref.url, `missing official URL on ${o.id}`);
    if (!/^https:\/\/attack\.mitre\.org\/(?:techniques|tactics)\/[A-Z0-9/]+\/?$/.test(officialUrl)) fail(`invalid official URL on ${o.id}`);
    return {attackId:ref.external_id, stixId:o.id, name:requireText(o.name, `missing name on ${o.id}`), officialUrl, description:typeof o.description === "string" ? o.description : "", sourceVersion:typeof o.x_mitre_version === "string" ? o.x_mitre_version : null, ...flags(o)};
  };
  const matrices = objects.filter(o => o.type === "x-mitre-matrix" && inDomain(o) && !flags(o).revoked && !flags(o).deprecated);
  if (matrices.length !== 1) fail("expected exactly one active Enterprise matrix");
  const tactics = [];
  const tacticsByShortName = new Map();
  const tacticIds = new Set();
  for (const id of list(matrices[0].tactic_refs, "matrix tactics missing")) {
    const object = byId.get(id);
    if (!object || object.type !== "x-mitre-tactic" || !inDomain(object)) fail(`unresolved Enterprise tactic ${id}`);
    const tactic = identity(object, /^TA\d{4}$/);
    const shortName = requireText(object.x_mitre_shortname, `missing short name on ${id}`);
    if (tacticsByShortName.has(shortName) || tacticIds.has(tactic.attackId)) fail(`duplicate tactic ${shortName}`);
    tacticsByShortName.set(shortName, tactic.attackId);
    tacticIds.add(tactic.attackId);
    tactics.push({...tactic, shortName, position:tactics.length});
  }
  if (!tactics.length) fail("empty matrix");
  const techniques = [];
  const techniqueByStix = new Map();
  const attackIds = new Set();
  for (const object of objects) {
    if (object.type !== "attack-pattern" || !inDomain(object)) continue;
    if (object.spec_version !== "2.1") fail(`unsupported STIX version on ${object.id}`);
    const tech = identity(object, /^T\d{4}(?:\.\d{3})?$/);
    if (attackIds.has(tech.attackId)) fail(`duplicate technique ${tech.attackId}`);
    if (typeof object.x_mitre_is_subtechnique !== "boolean" && object.x_mitre_is_subtechnique !== undefined) fail(`invalid sub-technique flag on ${tech.attackId}`);
    const isSubtechnique = object.x_mitre_is_subtechnique === true;
    if (isSubtechnique !== tech.attackId.includes(".")) fail(`sub-technique identity mismatch ${tech.attackId}`);
    const memberships = new Set();
    for (const phase of list(object.kill_chain_phases ?? [], `invalid tactic memberships on ${tech.attackId}`)) {
      if (phase?.kill_chain_name !== "mitre-attack") continue;
      const tacticId = tacticsByShortName.get(phase.phase_name);
      if (!tacticId) fail(`unresolved tactic ${phase.phase_name} on ${tech.attackId}`);
      memberships.add(tacticId);
    }
    if (!memberships.size && !tech.revoked && !tech.deprecated) fail(`no tactics on active technique ${tech.attackId}`);
    const platforms = list(object.x_mitre_platforms ?? [], `invalid platforms on ${tech.attackId}`).map(p=>requireText(p, `empty platform on ${tech.attackId}`));
    const row = {...tech,isSubtechnique,parentAttackId:null,tacticIds:tactics.filter(t=>memberships.has(t.attackId)).map(t=>t.attackId),platforms:sort(new Set(platforms))};
    attackIds.add(row.attackId);
    techniqueByStix.set(row.stixId,row);
    techniques.push(row);
  }
  if (!techniques.length) fail("empty technique catalog");
  for (const rel of objects) {
    if (rel.type !== "relationship" || rel.relationship_type !== "subtechnique-of" || flags(rel).revoked || flags(rel).deprecated) continue;
    const child = techniqueByStix.get(rel.source_ref);
    const parent = techniqueByStix.get(rel.target_ref);
    if (!child && !parent) continue;
    if (!child || !parent || !child.isSubtechnique || parent.isSubtechnique) fail(`invalid parent relationship ${rel.id}`);
    if (child.parentAttackId !== null) fail(`duplicate parent relationship ${child.attackId}`);
    child.parentAttackId = parent.attackId;
  }
  for (const tech of techniques) {
    if (tech.isSubtechnique && !tech.parentAttackId && !tech.revoked && !tech.deprecated) fail(`missing active sub-technique parent ${tech.attackId}`);
  }
  techniques.sort((a,b)=>a.attackId < b.attackId ? -1 : a.attackId > b.attackId ? 1 : 0);
  return {domain,tactics,techniques,statistics:{tactics:tactics.length,techniques:techniques.length,subtechniques:techniques.filter(t=>t.isSubtechnique).length,revoked:techniques.filter(t=>t.revoked).length,deprecated:techniques.filter(t=>t.deprecated).length,historicalSubtechniquesWithoutParent:techniques.filter(t=>t.isSubtechnique && !t.parentAttackId).length}};
}

export function lookupTechnique(catalog, input) {
  if (!catalog || !Array.isArray(catalog.techniques)) return {status:"CATALOG_UNAVAILABLE",technique:null};
  const id = typeof input === "string" ? input.trim().toUpperCase() : "";
  if (!/^T\d{4}(?:\.\d{3})?$/.test(id)) return {status:"INVALID_ID",technique:null};
  const technique = catalog.techniques.find(t=>t.attackId===id) ?? null;
  return {status:!technique?"UNKNOWN_ID":technique.revoked?"REVOKED":technique.deprecated?"DEPRECATED":"CATALOG_MATCHED",technique};
}

export function searchTechniques(catalog, options = {}) {
  if (!catalog || !Array.isArray(catalog.techniques)) return {status:"CATALOG_UNAVAILABLE",total:null,items:[]};
  const q = String(options.query??"").trim().toLowerCase().slice(0,200);
  const status = options.status??"active";
  const offset = options.offset??0;
  const limit = options.limit??50;
  if (!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100||!["active","historical","all"].includes(status)) throw new Error("Invalid catalog search options");
  const names = new Map(catalog.techniques.map(t=>[t.attackId,t.name]));
  const matches = catalog.techniques.filter(t=>{
    const historical=t.revoked||t.deprecated;
    return (status==="all"||(status==="historical"?historical:!historical))&&
      (!options.tacticId||t.tacticIds.includes(options.tacticId))&&
      (!options.platform||t.platforms.includes(options.platform))&&
      (!q||[t.attackId,t.name,t.parentAttackId??"",names.get(t.parentAttackId)??""].some(s=>s.toLowerCase().includes(q)));
  });
  return {status:"AVAILABLE",total:matches.length,items:matches.slice(offset,offset+limit)};
}
