import type {Editor,JSONContent} from "@tiptap/react";
import {preflightReportDoc} from "@/lib/reports/schema";
import {referenceTable,type TechniqueReference} from "@/lib/attack/matrix-picker";
import {fusionReferenceTable,type FusionDocumentReference} from "@/lib/fusion/document-references";
function insertBlocks(editor:Editor|null,blocks:JSONContent[]){
 if(!editor)throw Error("Open an editable document first.");
 const current=editor.getJSON(),checked=preflightReportDoc({...current,content:[...(current.content??[]),...blocks]});
 if(!checked.ok)throw Error(checked.message+" Select fewer records or use a new document.");
 if(!editor.chain().focus().insertContent(blocks).run())throw Error("Unable to insert the selected table at this position.");
}
export function insertAttackReferences(editor:Editor|null,rows:TechniqueReference[]){if(rows.length)insertBlocks(editor,referenceTable(rows));}
export function insertFusionReferences(editor:Editor|null,rows:FusionDocumentReference[],includeSummary:boolean){if(rows.length)insertBlocks(editor,fusionReferenceTable(rows,includeSummary));}
