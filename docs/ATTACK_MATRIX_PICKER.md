# Full Enterprise ATT&CK Matrix Picker

The Investigation defaults to the full Enterprise catalog instead of project-only techniques. The shared matrix picker exposes every official tactic column, expandable sub-techniques, search, platform filters, explicit selection and one selection per technique ID across multiple tactics.

- Adversary Behavior Analysis and Fusion Evidence Inventory: add selected official technique records with an atomic conflict-ignore insert; existing canonical records and analyst edits remain intact. Newly added records are independent taxonomy references, not source mappings or observed behavior.
- Notes and Reports: insert an editable table of IDs, names, technique/sub-technique kind and tactic names directly into the document at the cursor. Document insertion is bounded to 100 selections, uses existing Tiptap document validation and autosave; optional explicit addition to Investigation.
- Source Reader and embedded Fusion Processing: select one technique from the full matrix, then continue the existing explicit annotation mapping provenance workflow (context and rationale required).
- Read-only historical techniques can be viewed but cannot be newly added through this picker. The legacy historical mapping workflow is still available.
- The owner-scoped endpoint retrieves only lightweight verified catalog metadata, validates submitted IDs against the pinned catalog server-side, rejects unknown/historical IDs and derives official metadata itself. No database migration or new relationship model.

The matrix defaults to fit-all-tactics columns with a wide-column option and horizontal overflow on small screens. In Notes and Reports, a separate Fusion document picker searches all authorized inventory types (including research notes) with 25-row pagination. The analyst selects up to 25 existing records across pages and inserts a structured snapshot with type, title and ID. Bounded summaries are off by default and explicitly opt-in. The document may contain sensitive titles or IDs; review before sharing. Neither document snapshots nor independent technique selection assert a new behavioral relationship.

## Simplified analyst workflow
The main Behavior workspace now opens with a concise Investigation TTP table, four inline metrics, search and tactic filter. Advanced filters are collapsed. The tactic overview displays counts and up to three examples per tactic, with navigation to the filtered list. The full catalog is available on demand in the shared Add techniques dialog. That dialog uses compact cells, internal scrolling, tactic filtering and a list view; historical and platform options are collapsed. No database changes.
