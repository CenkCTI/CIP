import { FactualChangesPage } from "@/components/techint/factual-changes";
import { requireUser } from "@/lib/auth";
import { globalRangeSchema } from "@/lib/baykush-node/range";
import { getNodeChanges } from "@/lib/baykush-node/queries";

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string; asOf?: string; cursor?: string; measurement?: string }> }) {
  await requireUser();
  const query=await searchParams;
  const range=globalRangeSchema.catch("24h").parse(query.range);
  const now=new Date();
  const requested=typeof query.asOf==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(query.asOf)?new Date(query.asOf):null;
  const anchor=requested&&Number.isFinite(requested.getTime())&&requested.toISOString()===query.asOf&&requested<=now?requested:null;
  const cursor=anchor&&typeof query.cursor==="string"&&query.cursor.length<=2048&&/^[A-Za-z0-9_-]+$/.test(query.cursor)?query.cursor:undefined;
  const asOf=(anchor??now).toISOString();
  const measurement=typeof query.measurement==="string"&&query.measurement.length<=256?query.measurement:undefined;
  const feed=await getNodeChanges(range,new Date(asOf),cursor).catch(()=>null);
  return <FactualChangesPage feed={feed} range={range} asOf={asOf} cursor={cursor} measurement={measurement} invalidCursor={query.cursor!==undefined&&!cursor}/>;
}
