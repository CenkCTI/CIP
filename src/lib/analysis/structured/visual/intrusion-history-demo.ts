import {integrationFixture} from "./intrusion-integration-demo";
import {historyBundleSchema,type HistoryBundle} from "./history-model";
import type {Population} from "./intrusion-integration";
export function intrusionHistoryBundle(p:Population):HistoryBundle{
 return historyBundleSchema.parse({kind:"SESSION",schemaVersion:1,revision:p.session.revision,savedAt:p.session.updated_at,token:"a".repeat(64),session:p.session,entries:p.entries.map(e=>({...e,project_id:p.session.project_id}))});
}
export function intrusionHistoryFixtures(){const f=integrationFixture();return [intrusionHistoryBundle(f.diamond),intrusionHistoryBundle(f.chain),intrusionHistoryBundle(f.pyramid)] as const;}
