import { FactualChangesPage } from "@/components/techint/factual-changes";
import { requireUser } from "@/lib/auth";
import { globalRangeSchema } from "@/lib/baykush-node/range";
import { getNodeChanges } from "@/lib/baykush-node/queries";

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireUser();
  const range = globalRangeSchema.catch("24h").parse((await searchParams).range);
  const feed = await getNodeChanges(range).catch(() => null);
  return <FactualChangesPage feed={feed} range={range}/>;
}
