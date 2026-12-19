// Disposable PostgreSQL contract fixture. Run with @electric-sql/pglite installed locally.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
// Optional --native runs on a private, disposable loopback instance. Never accept a database URL.
async function startNative() {
  const { Client } = await import("pg");
  const { mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
  const { execFileSync } = await import("node:child_process");
  const root = mkdtempSync("/tmp/preview5-");
  const dir = root + "/data";
  const run = (name, args) =>
    execFileSync(name, ["-D", dir, ...args], { stdio: "pipe" });
  const password = randomUUID();
  const port = 50000 + Math.floor(Math.random() * 10000);
  writeFileSync(root + "/pw", password + "\n", { mode: 0o600 });
  run("initdb", [
    "-U",
    "fixture",
    "--no-locale",
    "-E",
    "UTF8",
    "-A",
    "scram-sha-256",
    "--pwfile=" + root + "/pw",
  ]);
  run("pg_ctl", [
    "-l",
    root + "/log",
    "-o",
    "-h 127.0.0.1 -k '' -p " + port,
    "-w",
    "start",
  ]);
  const connect = async () => {
    const client = new Client({
      host: "127.0.0.1",
      password,
      port,
      user: "fixture",
      database: "postgres",
      ssl: false,
      statement_timeout: 5000,
    });
    await client.connect();
    return client;
  };
  const primary = await connect();
  return {
    query: primary.query.bind(primary),
    exec: primary.query.bind(primary),
    connect,
    async close() {
      await primary.end();
      run("pg_ctl", ["-m", "immediate", "-w", "stop"]);
      rmSync(root, { recursive: true });
    },
  };
}
const db = process.argv.includes("--native")
  ? await startNative()
  : new PGlite();

const sql = (name) =>
  readFileSync(
    new URL("../supabase/migrations/" + name + ".sql", import.meta.url),
    "utf8",
  );
const migration = sql("20261219000100_preview5_report_provenance");
const legacy = sql("202607300022_phase2_1f_intelligence_products_versioning");
const [owner, other, p, q, r, j, pin, s, out, old, bad] = Array.from(
  { length: 11 },
  randomUUID,
);
const val = async (expr, args = []) =>
  (await db.query("select " + expr + " as value", args)).rows[0].value;
const denied = (fn, code) => assert.rejects(fn, (e) => e.code === code);
try {
  await assert.rejects(db.exec(migration), /preview5_requires/);
  await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql as $$select current_setting('fixture.uid')::uuid$$;
create table projects(id uuid primary key,owner_id uuid);
create function project_is_owned(uuid) returns boolean language sql security definer as $$select exists(select from public.projects where id=$1 and owner_id=auth.uid())$$;
create table reports(project_id uuid,id uuid primary key,draft_revision bigint,lifecycle_status text,current_version_number int,title text,product_type text,content jsonb,unique(project_id,id));
create table report_versions(id uuid primary key default gen_random_uuid(),project_id uuid,report_id uuid,version_number int,title_snapshot text,product_type_snapshot text,content_snapshot jsonb,executive_summary_snapshot text,key_judgments_snapshot text,confidence_snapshot text,intelligence_gaps_snapshot text,recommendations_snapshot text,change_summary text,created_by uuid,unique(project_id,report_id,id));
create table report_references(id uuid,project_id uuid,report_id uuid);
create table structured_judgment_revisions(project_id uuid,judgment_id uuid,id uuid,revision int,title text,status text,confidence text,question_id uuid,saved_at timestamptz,data jsonb,basis_hash text,unique(project_id,judgment_id,id));
create table structured_judgment_basis(project_id uuid,judgment_id uuid,version_id uuid,role text,record_id uuid,binding jsonb);
create table structured_analysis_sessions(project_id uuid,id uuid,revision int);
create table structured_frozen_outputs(project_id uuid,session_id uuid,id uuid,source_kind text,source_revision int,source_token text,output_type text,renderer_version int,schema_version int,selection jsonb,content_fingerprint text,payload jsonb,created_at timestamptz);
grant select on all tables in schema public to authenticated;
insert into projects values('${p}','${owner}'),('${q}','${owner}');
insert into reports values('${p}','${r}',2,'DRAFT',1,'Test','OTHER','{}');
insert into report_versions(id,project_id,report_id) values('${old}','${p}','${r}');
insert into structured_judgment_revisions values('${p}','${j}','${pin}',1,'Test','IN_REVIEW','LOW',null,now(),'{}','hash'),('${q}','${j}','${bad}',2,'Foreign','DRAFT',null,null,now(),'{}','hash');
insert into structured_judgment_basis values('${p}','${j}','${pin}','LIMITATION',gen_random_uuid(),'{}');
insert into structured_analysis_sessions values('${p}','${s}',3);
insert into structured_frozen_outputs values('${p}','${s}','${out}','SESSION',2,'token','ACH',1,1,'{}','hash','{"contract":"citem.analytical-output.v1","captureMode":"FROZEN","outputId":"${out}","source":{"revision":2}}',now());
`);
  for (const name of ["guard_version_reference", "create_report_version"]) {
    const start = legacy.indexOf("create function public." + name + "(");
    assert(start >= 0);
    await db.exec(
      legacy.slice(
        start,
        legacy.indexOf("$$;", legacy.indexOf("$$", start) + 2) + 3,
      ),
    );
  }
  await db.exec(migration);
  const login = (uid) =>
    db.exec(`reset role; set fixture.uid='${uid}'; set role authenticated`);
  const read = (v = null) => val("read_report_basis_v1($1,$2,$3)", [p, r, v]);
  const change = (g, op, t, id = null, d = 2) =>
    val("change_report_basis_v1($1,$2,$3,$4,$5,$6,$7,$8)", [
      p,
      r,
      d,
      g,
      op,
      t,
      id,
      id ? "CONTEXT" : null,
    ]);
  // Synthetic material projections and a rolled-back transfer scenario.
  await db.exec("begin");
  await db.exec(`create table public.analysis_canvas_edges(id uuid, project_id uuid, canvas_id uuid, source_id uuid, target_id uuid, relation_type text, rationale text, created_at timestamp with time zone);
create table public.analysis_canvas_items(id uuid, project_id uuid, canvas_id uuid, kind text, content text, x double precision, y double precision, width double precision, height double precision, z_index integer, created_at timestamp with time zone, updated_at timestamp with time zone, record_type text, record_id uuid, group_id uuid, preview_page integer);
create table public.analysis_canvases(id uuid, project_id uuid, created_by uuid, name text, revision bigint, created_at timestamp with time zone, updated_at timestamp with time zone);
create table public.analytic_hypothesis_current_v1(id uuid, project_id uuid, hypothesis_id uuid, revision integer, title text, proposition text, disconfirmation_test text, status text, rationale text, authored_by uuid, authored_at timestamp with time zone, supersedes_id uuid, request_id uuid, input_sha256 text);
create table public.campaign_mitre_techniques(id uuid, project_id uuid, campaign_id uuid, mitre_technique_id uuid, created_at timestamp with time zone);
create table public.campaigns(id uuid, project_id uuid, name text, description text, start_date date, end_date date, targets text[], created_at timestamp with time zone, updated_at timestamp with time zone);
create table public.entity_relationships(id uuid, project_id uuid, source_type text, source_id uuid, target_type text, target_id uuid, relationship_type text, description text, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone);
create table public.fusion_inventory_requirement_scope_v1(project_id uuid, record_type text, record_id uuid, title text, summary text, preview_text text, created_at timestamp with time zone, updated_at timestamp with time zone, origin_kind text, source_id uuid, source_annotation_id uuid, processing_state text, metadata jsonb, annotation_ids uuid[], source_ids uuid[], gap_ids uuid[], requirement_ids uuid[], country_codes text[], assigned_source_ids uuid[], assigned_gap_ids uuid[], assigned_requirement_ids uuid[], annotation_credibility smallint, annotation_credibility_stale boolean, annotation_reviewed_at timestamp with time zone, annotation_review_id uuid, annotation_subject_status text, annotation_source_reliability text, annotation_source_reliability_stale boolean, attack_ids text[], direct_requirement_ids uuid[], inherited_requirement_ids uuid[], all_requirement_ids uuid[]);
create table public.indicators(id uuid, project_id uuid, value text, normalized_value text, type text, confidence text, source text, tags text[], first_seen timestamp with time zone, last_seen timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone, status text, analyst_rationale text, current_relevance text);
create table public.investigation_questions(id uuid, project_id uuid, question text, status text, sort_order integer, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone);
create table public.mitre_techniques(id uuid, project_id uuid, technique_id text, technique_name text, tactic text, description text, created_at timestamp with time zone, updated_at timestamp with time zone);
create table public.source_annotations(id uuid, project_id uuid, source_id uuid, asset_id uuid, annotation_type text, page_number integer, rects jsonb, selected_text text, comment text, annotation_group_id uuid, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone, geometry_version smallint, anchor_kind text, processing_state text, processing_note text, processed_at timestamp with time zone, processed_by uuid);
create table public.source_claims(id uuid, project_id uuid, claim_summary text, claim_kind text, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone);
create table public.sources(id uuid, project_id uuid, title text, source_type text, publisher text, url text, published_at timestamp with time zone, accessed_at timestamp with time zone, reliability text, origin_kind text, verification_state text, description text, analyst_notes text, evidence_id uuid, external_key text, archived_at timestamp with time zone, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone, collection_rationale text, review_status text, reviewed_at timestamp with time zone, reviewed_by uuid);
create table public.structured_analysis_entries(id uuid, project_id uuid, session_id uuid, kind text, data jsonb, archived boolean, revision integer, updated_at timestamp with time zone);


create table public.technique_behavior_assessment_reviews(id uuid, project_id uuid, assessment_id uuid, mitre_technique_id uuid, revision integer, supersedes_id uuid, request_id uuid, input_fingerprint text, assessment_scope text, assessment_context text, observation_start date, observation_end date, assessment_status text, assessment_rationale text, supporting_reference_ids uuid[], contradicting_reference_ids uuid[], limitations text, coverage_context text, alternative_interpretations text, catalog_release_id text, technique_version_token text, material_fingerprint text, reviewed_by uuid, reviewed_at timestamp with time zone);
create table public.timeline_events(id uuid, project_id uuid, event_name text, event_date timestamp with time zone, description text, related_entity_type text, related_entity_id uuid, created_at timestamp with time zone, updated_at timestamp with time zone, basis text, activity_phase text, assessment_status text, confidence text, analyst_rationale text, occurred_end_at timestamp with time zone, time_precision text, time_label text);
create table public.evidence(id uuid,project_id uuid,title text,description text,type text,updated_at timestamptz);
alter table public.structured_analysis_sessions add column title text,add column method text,add column status text,add column question text,add column updated_at timestamptz;
alter table public.reports add column author_id uuid;
create type public.report_reference_type as enum ('SOURCE','INDICATOR','EVIDENCE','MITRE_TECHNIQUE','TIMELINE_EVENT');
alter table public.report_references add column reference_type public.report_reference_type,add column source_id uuid,add column indicator_id uuid,add column evidence_id uuid,add column mitre_technique_id uuid,add column timeline_event_id uuid,add column created_by uuid;
grant select on all tables in schema public to authenticated;

  update public.reports set author_id='${owner}';
  insert into public.indicators(project_id,id,value,type,status) values('${p}','${bad}','example.test','DOMAIN','UNVERIFIED');
  insert into public.fusion_inventory_requirement_scope_v1(project_id,record_type,record_id,direct_requirement_ids,inherited_requirement_ids,all_requirement_ids)
  values('${p}','INDICATOR','${bad}',array['${j}'::uuid],array['${q}'::uuid],array['${j}'::uuid,'${q}'::uuid]);`);
  await db.exec(sql("20261219000200_preview5_production"));
  await login(owner);
  const indicator = await val(
    "(select to_jsonb(t) from report_materials_v1 t where kind='INDICATOR' and direct_ids @> array[$1::uuid])",
    [j],
  );
  assert.deepEqual(indicator.inherited_ids, [q]);
  const material = { kind: "INDICATOR", id: bad, token: indicator.token };
  const transfer = (rows) =>
    val(
      'transfer_report_material_v1($1,$2,2,0,0,$3,\'{"type":"doc","content":[{"type":"paragraph"}]}\',true)',
      [p, r, JSON.stringify(rows)],
    );
  await db.exec("savepoint invalid_transfer");
  await denied(
    () => transfer([material, { ...material, token: "stale" }]),
    "40001",
  );
  await db.exec("rollback to invalid_transfer");
  assert.equal(await val("(select count(*)::int from report_references)"), 0);
  const judgment = await val(
    "(select to_jsonb(t) from report_materials_v1 t where kind='JUDGMENT' and id=$1)",
    [pin],
  );
  const receipt = await transfer([
    material,
    { kind: judgment.kind, id: pin, token: judgment.token },
  ]);
  assert.equal(receipt.draft, 3);
  assert.equal(receipt.generation, 3);
  await login(other);
  assert.equal(await val("(select count(*)::int from report_production)"), 0);
  await db.exec("reset role");
  await db.exec(
    `insert into public.report_versions(project_id,report_id,id) values('${p}','${r}',gen_random_uuid())`,
  );
  assert.equal(
    await val(
      "(select pins->'INDICATOR:${bad}'->>'title' from report_version_production)".replace(
        "${bad}",
        bad,
      ),
    ),
    "example.test",
  );
  // Exercise the real review gate inside this disposable transaction.
  await db.exec(`alter table report_versions add column version_status text default 'SAVED',add column published_at timestamptz,add column superseded_at timestamptz;
  alter table reports add column authoritative_version_id uuid,add column published_at timestamptz;`);
  const startPublish = legacy.indexOf(
    "create function public.publish_report_version(",
  );
  await db.exec(
    legacy.slice(startPublish, legacy.indexOf("end $$;", startPublish) + 7),
  );
  await db.exec(
    "create table public.report_version_references(id uuid,project_id uuid,report_id uuid,report_version_id uuid)",
  );
  await db.exec(sql("20261219000300_preview5_review"));
  const reviewedVersion = randomUUID();
  await db.exec(`insert into report_versions(id,project_id,report_id,content_snapshot,confidence_snapshot)
   values('${reviewedVersion}','${p}','${r}','{"type":"doc","content":[{"type":"paragraph"}]}','Moderate')`);
  await login(owner);
  const quality = () =>
    val("read_report_quality_v1($1,$2,$3)", [p, r, reviewedVersion]);
  const publish = (hash) =>
    val("publish_reviewed_report_v1($1,$2,$3,$4)", [
      p,
      r,
      reviewedVersion,
      hash,
    ]);
  const decide = (hash, ids) =>
    val(
      "review_report_version_v1($1,$2,$3,$4,'APPROVE',$5,'Reviewed evidence')",
      [p, r, reviewedVersion, hash, ids],
    );
  const started = performance.now();
  for (let i = 0; i < 20; i++) await quality();
  console.log(
    "Review fixture 20 reads (ms)",
    Math.round(performance.now() - started),
  );
  await db.exec("savepoint legacy_block");
  const legacyQuality = await val("read_report_quality_v1($1,$2,$3)", [
    p,
    r,
    old,
  ]);
  assert.ok(legacyQuality.findings.some((f) => f.severity === "BLOCK"));
  await denied(
    () =>
      val(
        "review_report_version_v1($1,$2,$3,$4,'APPROVE',array[]::text[],'review')",
        [p, r, old, legacyQuality.fingerprint],
      ),
    "22023",
  );
  await db.exec("rollback to legacy_block");
  const findings = await quality();
  assert.ok(findings.findings.some((f) => f.severity === "REVIEW"));
  await db.exec("savepoint gate");
  await denied(() => publish(findings.fingerprint), "42501");
  await db.exec("rollback to gate; savepoint acknowledgements");
  await denied(() => decide(findings.fingerprint, []), "40001");
  await db.exec("rollback to acknowledgements");
  const approved = await decide(
    findings.fingerprint,
    findings.findings.filter((f) => f.severity === "REVIEW").map((f) => f.id),
  );
  assert.equal(approved.review.decision, "APPROVE");
  await db.exec("savepoint direct");
  await denied(
    () => val("publish_report_version($1,$2,$3)", [p, r, reviewedVersion]),
    "42501",
  );
  await db.exec("rollback to direct");
  await db.exec("savepoint changed_basis; reset role");
  await db.exec(
    `update structured_judgment_revisions set revision=2 where id='${pin}'`,
  );
  await login(owner);
  await db.exec("savepoint stale_publication");
  await denied(() => publish(findings.fingerprint), "42501");
  await db.exec("rollback to changed_basis");
  await login(owner);
  await publish(findings.fingerprint);
  assert.equal((await quality()).status, "PUBLISHED");
  await login(other);
  await db.exec("savepoint foreign_review");
  await denied(quality, "42501");
  await db.exec("rollback to foreign_review; reset role");
  console.log(
    "PASS review gate, acknowledgements, publication and owner isolation",
  );
  await db.exec("rollback");
  console.log(
    "PASS atomic production transfer, stale rollback, scoped snapshots",
  );
  await login(owner);
  assert.deepEqual(await read(old), { legacy: true });
  await denied(() => change(0, "JUDGMENT", j, bad), "42501");
  await denied(() => change(0, "JUDGMENT", j, pin, 1), "40001");
  const first = await change(0, "JUDGMENT", j, pin);
  assert.deepEqual(await change(0, "JUDGMENT", j, pin), first);
  assert.equal(first.generation, 1);
  await denied(() => change(0, "SESSION", s, out), "40001");
  await change(1, "SESSION", s, out);
  assert.equal(
    (await read()).bindings.find((x) => x.kind === "SESSION").latestRevision,
    3,
  );
  const save = (g) =>
    val("(create_checked_report_version_v1($1,$2,2,$3,1,$4)).id", [
      p,
      r,
      g,
      JSON.stringify({
        changeSummary: "v",
        executiveSummary: "e",
        keyJudgments: "k",
        confidence: "c",
        intelligenceGaps: "g",
        recommendations: "r",
      }),
    ]);
  await denied(() => save(1), "40001");
  const version = await save(2);
  await denied(() => save(2), "40001");
  const frozen = await read(version);
  assert.equal(frozen.bindings.length, 2);
  assert.equal(
    frozen.bindings.find((x) => x.judgment_id).snapshot.basis[0].role,
    "LIMITATION",
  );
  await change(2, "UNLINK", first.bindingId);
  assert.deepEqual(await read(version), frozen);
  await denied(() => db.exec("delete from report_version_provenance"), "42501");
  await login(other);
  assert.equal(await read(), null);
  assert.equal(
    await val("(select count(*)::int from report_version_provenance)"),
    0,
  );
  await denied(() => change(3, "JUDGMENT", j, pin), "42501");
  await db.exec("reset role");
  await denied(
    () => db.exec("update report_version_provenance set bindings='[]'"),
    "55000",
  );
  await db.exec(
    `insert into report_references values(gen_random_uuid(),'${p}','${r}');delete from report_references;`,
  );
  await login(owner);
  assert.equal((await read()).generation, 5);
  await db.exec("reset role");
  await db.exec(
    "insert into structured_judgment_basis select '" +
      p +
      "','" +
      j +
      "','" +
      pin +
      "','SUPPORTING',gen_random_uuid(),jsonb_build_object('text',repeat('x',7700)) from generate_series(1,170)",
  );
  await login(owner);
  await denied(() => change(5, "JUDGMENT", j, pin), "23514");
  assert.equal((await read()).generation, 5);
  await db.exec("reset role; set role anon");
  await denied(() => read(), "42501");
  await login(owner);
  await change(5, "UNLINK", (await read()).bindings[0].id);
  await db.exec("reset role; delete from structured_frozen_outputs;");
  await login(owner);
  assert.deepEqual(await read(version), frozen);
  if (db.connect) {
    const second = await db.connect();
    try {
      await second.query(`set fixture.uid='${owner}';set role authenticated`);
      await db.exec("reset role; delete from structured_judgment_basis");
      await login(owner);
      const linked = await change(6, "JUDGMENT", j, pin);
      await db.exec("begin");
      await change(7, "UNLINK", linked.bindingId);
      const pending = denied(
        () =>
          second.query(
            "select create_checked_report_version_v1($1,$2,2,7,2,'{}')",
            [p, r],
          ),
        "40001",
      );
      const blocked = await val(
        "exists(select from pg_locks where pid=$1 and not granted)",
        [second.processID],
      );
      if (!blocked) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        assert.equal(
          await val(
            "exists(select from pg_locks where pid=$1 and not granted)",
            [second.processID],
          ),
          true,
        );
      }
      await db.exec("commit");
      await pending;
      assert.equal((await read()).versionNumber, 2);

      console.log("PASS concurrent unlink vs checked version");
    } finally {
      await second.end();
    }
  }
  console.log("PASS preview5 provenance contract");
} finally {
  await db.close();
}
