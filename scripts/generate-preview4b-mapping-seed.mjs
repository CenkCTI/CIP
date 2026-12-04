import { readInstalledCatalog } from "./attack-catalog-artifact.mjs";
const { status,catalog }=await readInstalledCatalog("data/attack");
if(status!=="AVAILABLE")throw new Error("Verified catalog required");
const literal=value=>"'"+String(value).replaceAll("'","''")+"'";
const tacticNames=new Map(catalog.tactics.map(t=>[t.attackId,t.name]));
const rows=catalog.techniques.map(t=>[
  literal(catalog.release.version),literal(t.attackId),literal(t.name),
  "array["+t.tacticIds.map(id=>literal(tacticNames.get(id))).join(",")+"]::text[]",
  String(t.revoked),String(t.deprecated),
].join(","));
const sql="-- Generated from verified Enterprise "+catalog.release.version+"; dataset SHA-256 "+catalog.release.datasetSha256+"\n"+
  "insert into public.attack_catalog_mapping_reference (release_version,attack_id,name,tactics,revoked,deprecated) values\n"+
  rows.map(row=>"("+row+")").join(",\n")+";\n";
process.stdout.write(sql);
