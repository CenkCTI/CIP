# PREVIEW-3 acceptance

## Automated checks

Run `npm run lint`, `npm run typecheck`, `npm test`, and `NEXT_TELEMETRY_DISABLED=1 npm run build` from the CİTEM checkout.

Use disposable PostgreSQL 16+, with local credentials permitted to create a database and the standard dblink extension available. The acceptance runner creates a separate CİTEM database and uses the existing authorization fixtures.

```sh
bash scripts/test-fusion-workspace-migrations.sh
CITEM_TEST_084_AFTER_085=1 bash scripts/test-fusion-workspace-migrations.sh
```

The second run applies 085 before 084 then executes the same authorization and application-state assertions. The script never connects to BAYKUSH. Check results in [implementation status](PREVIEW_3_IMPLEMENTATION_STATUS.md).

## Authenticated browser acceptance pending

An authorized Supabase development project with the reviewed migration set and two test accounts is required. Use only synthetic activity and records.

- [ ] Create a Direction question, register a source and save highlight and underline annotations. Assign annotation credibility and source reliability separately.
- [ ] Use Fusion Add to Analysis to attach material to a new session. Check the backlink in the Fusion inspector. Use the reverse picker to add another canonical record.
- [ ] Capture several plausible explanations in SB. Group and evaluate them. Convert ideas into hypotheses, an assumption and a gap. Verify the origin and destination links.
- [ ] Challenge an assumption in KAC. Add both supporting and conflicting material. Create a requirement and navigate back to the originating analysis.
- [ ] Assess sufficiency and independence in a selected QIC scope. Reopen the session and verify its saved distributions and rationale.
- [ ] Create an ACH comparison with at least three alternatives, multiple evidence rows and all cell states. Check the temporary sensitivity view and history after a save.
- [ ] Record signposts and distinguish adequately covered absence from Unknown. Verify the observation timeline and the dependency review indicator.
- [ ] Draft a judgment from several sessions with a finding and an information gap. Save In review, inspect the basis and mark it Reviewed with analyst-selected confidence.
- [ ] Change annotation credibility or material provenance, invalidate a KAC assumption and revise a hypothesis. Confirm affected sessions and judgment show Review Required, then reevaluate. Compare retained history with the newly reviewed basis.
- [ ] Try reading or mutating all these records from the second account. Verify scope and rejection for cross-Investigation material and feedback.
- [ ] Check the three workspace panels at 1366 × 768 and 1920 × 1080 and the stacked layout around 390 × 844. Verify focus, keyboard use, headings, horizontal matrix scroll, persistence after reload and console behavior.

The existing Fusion activity-audit trigger can prevent deletion of a populated Investigation with audited children. The integration test reproduces that baseline; an independent deletion fixture verifies the new history's privacy cascade with no bypass of the existing audit trigger.
