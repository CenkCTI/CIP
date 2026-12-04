# PREVIEW-3.1 acceptance

## Phase 3.1A targeted automated checks

Run from the checked-out PR branch:

    npm ci --no-audit --no-fund
    npm test -- tests/preview31a-projection.test.ts tests/preview31a-workspace.test.tsx
    npm run typecheck
    npm run lint
    NEXT_TELEMETRY_DISABLED=1 npm run build

The dedicated GitHub Actions workflow runs the same commands. Synthetic fixtures cover deterministic projection, identity deduplication, explicit relationships, unavailable/empty/archived records, conflicting and cross-session inputs, pinned/current provenance, graph and group contract validation, bounded projections, local search and selection, existing edit/history slots, output preview and isolated graph rendering failures.

## Authenticated browser acceptance (pending)

Use a disposable authorized Supabase environment, never production data. Create a synthetic Investigation and at least one session per method. Add material and valid analytical records through existing forms.

- Open Visual and select records from different kinds. Verify exact inspector revision, rationale, material context and review state against Records mode.
- Open a saved idea beyond the first page, an assumption, QIC dimension, ACH cell, signpost observation, finding and material reference from the inspector. Verify the original editor or immutable record is reached, with no revision change until an explicit save. Verify existing conversion/judgment links and legacy hash links.
- Test search, record type, reset, grouping, graph selection, graph scope, zoom/pan/fit, accessible graph links, panel collapse, expansion, and empty/unavailable states. Compare the session revision before and after presentation-only actions.
- Review Output preview scope, filter disclosure and pagination. Open History and verify the actual journal and pagination. No download or frozen-output claim at this phase.
- Test 1366x768, 1920x1080 and about 390px mobile width, keyboard navigation, focus, contrast and local scrolling. Exercise a near-limit 300-idea session and 8x40 ACH matrix. Measure actual render performance.
- With a second test account, attempt unauthorized session and reference access. Verify project-scoped rejection and no leakage through the projection. Existing owner-scoped reads are reused; the actual multi-account browser scenario is not established by unit tests.

Later phases append method-specific acceptance; the full synthetic Investigation scenario, frozen exports and fresh/upgrade migration acceptance remain final integration work.
