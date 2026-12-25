# PREVIEW-5 Phase 8 · Release readiness

## Decision

**Conditional / staging required.** The isolated repository checks pass as recorded below. Production readiness remains unconfirmed until the existing Supabase schema and migration history are reconciled and an authenticated staging deployment passes end-to-end acceptance. No production migration, merge, publication or research modification was performed.

## CI findings and fixes

At the original PR head `de94ad2`, Actions logs showed npm EUSAGE for missing Testing Library transitive dependencies. The lockfile was regenerated and a clean install verified. Two workflows assumed a Debian `16/main` cluster existed after package installation and suppressed startup failure. Both now use a health-checked PostgreSQL 16 service and install only the client on the runner.

Browser acceptance also identified unmounted visual controls. The controls are now mounted in Production tools. Version creation now flushes autosave, compares the draft revision, and calls the checked RPC. The proposed review migration revokes direct client access to the unchecked version creation RPC as well as the old publication RPC. Internal DOCX now includes frozen assessment and analytical provenance; version exports load frozen provenance and pins.

## Verification

- Node 22: clean npm ci, repository lint, typecheck, Vitest and production build. Lint warnings remain and are reported by CI.
- PostgreSQL 16.16: full ordered repository migration chain in a disposable database, Fusion/RLS and structured-analysis integration checks, PREVIEW-5 two-owner transaction and publication checks. PREVIEW-4B fresh and upgrade fixtures also passed.
- Browser: Chromium synthetic fixture runs the real editor, transfer controls, citation UI, full ACH, SAT table, PNG, checked-version UI, review gate UI, export preview, autosave conflict and mobile layout. HTTP and server actions are mocked in this browser test. The SQL acceptance separately exercises real database RPCs.
- Export tests inspect actual PDF and editable DOCX output, HTML/Markdown, and external preview digest enforcement. External free text still requires human review.
- Read-only catalog and aggregate inspection of the requested Microsoft 365 investigation confirmed existing reports and source material. No real identifiers, content or counts are committed here. No historical published version was available to validate against live data.

## Migration and access risks

The live catalog lacks the frozen-output contract from `202612040101`, as well as the proposed PREVIEW-5 objects. The live migration history uses different version identifiers from many repository files. A clean PostgreSQL replay does not establish that the same SQL can be applied safely to the existing Supabase database. Reconcile actual definitions, grants and migration history in an isolated Supabase staging clone, including dependencies of the frozen-output migration. Do not blindly replay all migrations or mark them applied.

The proposed migration removes authenticated access to legacy create/publish RPCs. Roll out the updated application and migrations together in staging. Existing saved versions without a complete snapshot must be recreated and reviewed. Supabase Auth, PostgREST, Storage policies and browser sessions have not been tested together in a full staging environment. Browser mocks cannot prove these integrations.

## Acceptance traceability

The original 25 acceptance criteria are tracked below. Pass indicates the stated automated evidence passed. Partial indicates a remaining staging or coverage gap.

| # | Criterion | Result and evidence |
|---|---|---|
| 1 | Existing reports open without content loss | Partial, legacy editor tests; live report opened only through read-only catalog inspection |
| 2 | Autosave and conflict handling | Pass, editor tests and Chromium conflict fixture |
| 3 | Analytical Judgment insertion | Pass, full-schema SQL binding and Chromium fixture |
| 4 | Correct judgment revision | Pass, SQL revision pin and post-update snapshot assertions |
| 5 | KAC, QIC, ACH and ISC output transfer | Partial, frozen-output SQL and projection tests; authenticated flow pending |
| 6 | IR direct and inherited filters | Pass, material projection and Fusion SQL checks |
| 7 | IOC table | Pass, material tests and Chromium |
| 8 | IOC defanging | Pass, material and export tests |
| 9 | ATT&CK taxonomy versus campaign mapping | Partial, reviewed mapping SQL and projection checks; authenticated flow pending |
| 10 | Citation numbering | Pass, publication tests and Chromium |
| 11 | Deterministic bibliography | Pass, publication tests |
| 12 | Figures and analytical tables in PDF | Pass, PDF embedding and rendering tests |
| 13 | Editable DOCX | Pass, Word XML and export route tests |
| 14 | Turkish in all exports | Pass, Turkish export fixtures across formats |
| 15 | Old versions survive source or judgment changes | Pass, full-schema SQL snapshot checks |
| 16 | Published report immutability | Pass, full-schema SQL |
| 17 | No references outside investigation | Pass, SQL scoped binding and isolation checks |
| 18 | Unauthorized report and asset access denied | Partial, two-owner SQL RLS passes; real Storage access pending |
| 19 | External export excludes internal sensitive metadata | Partial, projection and digest tests pass; free text requires human review |
| 20 | Honest intelligence gaps | Partial, quality findings and visual tests pass; authenticated review pending |
| 21 | AI cannot automatically approve or publish | Partial, SQL privilege and review gates pass; authenticated AI integration pending |
| 22 | Mobile and desktop | Pass, Chromium responsive fixture |
| 23 | Long-report performance | Partial, synthetic performance test passes; staging browser performance remains unmeasured |
| 24 | Legacy PDF, HTML and Markdown | Pass, export route and renderer tests |
| 25 | Existing version history preserved | Partial, legacy and snapshot tests pass; no live historical version available for comparison |

## Release blockers

1. Reconcile and validate the migration chain against an isolated copy of the existing Supabase schema, including the missing frozen-output contract.
2. Run authenticated staging E2E with two real test accounts and disposable projects, including Storage and exports.
3. Confirm the new GitHub Actions run at the final PR head and close the partial acceptance items in staging.

Release authorization remains with the project owner. Do not apply production migrations or merge this draft as part of these tests.
