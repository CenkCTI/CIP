# PREVIEW-4G — Detection Opportunities and ATT&CK Navigator export

Detection Opportunity is an analyst planning note associated with an existing Investigation technique. It stores required telemetry, idea, false positives, collection limitations, notes and one optional evidence link. Revision conflict prevents accidental overwriting. It is not a detection rule or coverage inventory. No matrix coverage scoring.

Official defensive references are extracted offline from the verified Enterprise 20.1 STIX bundle via scripts/generate-preview4g-defensive.mjs. Only actual active detects/mitigates relationships from detection strategy and mitigation objects are included; 706 technique IDs have supported references. Existing verified release and license remain unchanged. CI regenerates and compares the reference artifact.

Navigator layer format 4.5, as documented at https://github.com/mitre-attack/attack-navigator/blob/v5.3.2/layers/spec/v4.5/layerformat.md. Export chooses canonical Investigation techniques; the server validates membership, excludes historical/unknown IDs, deduplicates, and emits categorical explicit colors. No numeric scores, private comments, private URLs, source details or external upload. The user must approve export of the Investigation name and selected categories. Actual opening in an authenticated Navigator browser is a separate acceptance step.
