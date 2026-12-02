import type {Editor} from "@tiptap/react";
import {preflightReportDoc} from "@/lib/reports/schema";
import {referenceTable,type TechniqueReference} from "@/lib/attack/matrix-picker";
export function insertAttackReferences(editor:Editor|null,rows:TechniqueReference[]){
 if(!editor||!rows.length)throw Error("Open an editable document first.");
 const blocks=referenceTable(rows);
 const current=editor.getJSON();
 const checked=preflightReportDoc({...current,content:[...(current.content??[]),...blocks]});
 if(!checked.ok)throw Error(checked.message+" Select fewer techniques or use a new document.");
 if(!editor.chain().focus().insertContent(blocks).run())throw Error("Unable to insert the selected table at this position.");
}
