import { validatedFigures, readFigures } from "@/lib/reports/figure-png";
import { figuresSchema } from "@/lib/reports/visuals";
import { requireUser } from "@/lib/auth";
import { tiptapDocSchema } from "@/lib/reports/schema";
import { metadataSchema } from "@/lib/reports/publication";
import { z } from "zod";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const uuid = z.string().uuid();
const counter = z.number().int().nonnegative().safe();
const transfer = z
  .object({
    draft: counter,
    generation: counter,
    revision: counter,
    link: z.boolean(),
    selection: z
      .array(
        z
          .object({
            id: uuid,
            kind: z.string().max(80),
            token: z.string().length(32),
          })
          .strict(),
      )
      .max(25),
    figures: figuresSchema.optional(),
    metadata: metadataSchema.optional(),
    document: tiptapDocSchema.nullable(),
    remove: z.string().max(140).optional(),
  })
  .strict();
const query = z.object({
  page: z.coerce.number().int().min(0).max(10000).default(0),
  scope: z.enum(["direct", "inherited", "all"]).default("all"),
  ir: uuid.optional(),
  source: uuid.optional(),
  kind: z.string().max(80).optional(),
  q: z.string().trim().max(120).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  session: uuid.optional(),
  ...Object.fromEntries(
    ["status", "confidence", "verification", "method", "publisher", "type"].map(
      (k) => [k, z.string().max(120).optional()],
    ),
  ),
});
type Ctx = { params: Promise<{ id: string; reportId: string }> };
async function owned(ctx: Ctx) {
  const { id: p, reportId: r } = await ctx.params;
  if (!uuid.safeParse(p).success || !uuid.safeParse(r).success) return null;
  const { supabase: db, user } = await requireUser();
  const { data: project } = await db
    .from("projects")
    .select("id")
    .eq("id", p)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!project) return null;
  const { data: report } = await db
    .from("reports")
    .select("draft_revision")
    .eq("project_id", p)
    .eq("id", r)
    .eq("author_id", user.id)
    .maybeSingle();
  return report ? { db, p, r } : null;
}
const fail = (status: number) =>
  Response.json(
    {
      error:
        status === 409
          ? "Draft or material changed. Reload the material list and review before retrying."
          : status === 503
            ? "Production tools unavailable. Check the migration prerequisites."
            : "Unable to process this request.",
    },
    { status },
  );
export async function GET(req: Request, ctx: Ctx) {
  const auth = await owned(ctx);
  if (!auth) return fail(404);
  const { db, p, r } = auth;
  const params = new URL(req.url).searchParams;
  if (params.has("matrix")) {
    const session = params.get("matrix"),
      rev = Number(params.get("revision"));
    if (
      !uuid.safeParse(session).success ||
      !session ||
      !Number.isSafeInteger(rev)
    )
      return fail(400);
    const { data: entries, error } = await db
      .from("structured_analysis_entries")
      .select("id,kind,revision,data")
      .eq("project_id", p)
      .eq("session_id", session)
      .eq("archived", false)
      .in("kind", ["ACH_HYPOTHESIS", "ACH_EVIDENCE", "ACH_CELL"])
      .order("id")
      .limit(801);
    const { data: header } = await db
      .from("structured_analysis_sessions")
      .select("revision")
      .eq("project_id", p)
      .eq("id", session)
      .maybeSingle();
    if (error || !header || header.revision !== rev || entries.length > 800)
      return fail(409);
    return Response.json(
      entries.map((x) => ({
        ...x,
        data: Object.fromEntries(
          Object.entries(x.data).filter(([k]) =>
            [
              "title",
              "statement",
              "order",
              "diagnosticity",
              "memberId",
              "hypothesisVersion",
              "evidenceId",
              "evidenceRevision",
              "state",
            ].includes(k),
          ),
        ),
      })),
    );
  }
  if (params.get("state") === "1") {
    const [state, basis, irs, sources, sessions] = await Promise.all([
      db
        .from("report_production")
        .select("revision,pins,metadata,figures")
        .eq("project_id", p)
        .eq("report_id", r)
        .maybeSingle(),
      db.rpc("read_report_basis_v1", { p, r, v: null }),
      db
        .from("collection_requirements")
        .select("id,requirement")
        .eq("project_id", p)
        .order("sort_order")
        .limit(200),
      db
        .from("sources")
        .select("id,title")
        .eq("project_id", p)
        .order("title")
        .limit(200),
      db
        .from("structured_analysis_sessions")
        .select("id,title")
        .eq("project_id", p)
        .order("title")
        .limit(200),
    ]);
    if (state.error || basis.error || !basis.data) return fail(503);
    // Never infer uniqueness from a truncated source list.
    const catalog = params.has("resolveSources")
      ? await db
          .from("report_materials_v1")
          .select("id,kind,title,details,token", { count: "exact" })
          .eq("project_id", p)
          .eq("kind", "SOURCE")
          .limit(500)
      : null;
    const complete =
      catalog && !catalog.error && catalog.count === catalog.data?.length;
    const gallery = readFigures(state.data?.figures);
    if (
      gallery.invalid ||
      !metadataSchema.safeParse(state.data?.metadata ?? {}).success
    )
      return fail(422);
    return Response.json({
      revision: 0,
      pins: {},
      metadata: {},
      ...state.data,
      figures: gallery.figures,
      generation: basis.data.generation,
      versionNumber: basis.data.versionNumber,
      ...(catalog ? { catalog: complete ? catalog.data : null } : {}),
      irs: irs.data ?? [],
      sources: sources.data ?? [],
      sessions: sessions.data ?? [],
    });
  }
  const parsed = query.safeParse(Object.fromEntries(params));
  if (!parsed.success) return fail(400);
  const v = parsed.data;
  let rows = db.from("report_materials_v1").select("*").eq("project_id", p);
  if (v.kind) rows = rows.eq("kind", v.kind);
  if (v.ir) rows = rows.contains(v.scope + "_ids", [v.ir]);
  if (v.source) rows = rows.contains("source_ids", [v.source]);
  if (v.session) rows = rows.eq("details->>session", v.session);
  if (v.from) rows = rows.gte("stamp", v.from);
  if (v.to) rows = rows.lte("stamp", v.to + "T23:59:59.999999Z");
  for (const key of [
    "status",
    "confidence",
    "verification",
    "method",
    "publisher",
    "type",
  ]) {
    const value = params.get(key);
    if (value)
      rows = rows.ilike(
        "details->>" + key,
        "%" + value.replace(/[%_]/g, "\\$&") + "%",
      );
  }
  if (v.q) {
    const term = v.q.replace(/[^\p{L}\p{N}\s._:@/-]/gu, " ").trim();
    if (!term) return fail(400);
    rows = rows.or(
      'title.ilike."%' + term + '%",summary.ilike."%' + term + '%"',
    );
  }
  const { data, error } = await rows
    .order("stamp", { ascending: false, nullsFirst: false })
    .order("kind")
    .order("id")
    .range(v.page * 10, v.page * 10 + 10);
  if (error) return fail(503);
  return Response.json({ items: data.slice(0, 10), more: data.length > 10 });
}
export async function POST(req: Request, ctx: Ctx) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail(400);
  const auth = await owned(ctx);
  if (!auth) return fail(404);
  const { db, p, r } = auth;
  const reader = req.body?.getReader();
  if (!reader) return fail(400);
  const decoder = new TextDecoder();
  let raw = "",
    bytes = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    bytes += part.value.byteLength;
    if (bytes > 4400000) {
      await reader.cancel();
      return fail(413);
    }
    raw += decoder.decode(part.value, { stream: true });
  }
  raw += decoder.decode();
  const parsed = transfer.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(raw))
      .catch(() => null),
  );
  if (!parsed.success) return fail(400);
  const x = parsed.data;
  let images = null;
  try {
    if (x.figures) images = validatedFigures(x.figures);
  } catch {
    return fail(400);
  }
  const { data, error } = await db.rpc("transfer_report_material_v1", {
    p,
    r,
    d: x.draft,
    g: x.generation,
    n: x.revision,
    selection: x.selection,
    document: x.document,
    link_items: x.link,
    images,
    attributes: x.metadata ?? null,
    remove_key: x.remove ?? null,
  });
  if (error)
    return fail(
      error.code === "40001" ? 409 : error.code === "PGRST202" ? 503 : 400,
    );
  return Response.json(data);
}
