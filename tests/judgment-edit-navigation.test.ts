import {describe,expect,it} from "vitest";
import {judgmentEditHref,judgmentEditRequested} from "@/lib/analysis/structured/judgments";

describe("Analytical judgment edit navigation",()=>{
  it("opens the current record editor without selecting a historical revision",()=>{
    expect(judgmentEditHref("project","judgment")).toBe(
      "/projects/project/judgments/judgment?workspace=records&edit=1#edit-judgment");
  });
  it("preserves the incoming session attachment when editing from a seeded list",()=>{
    expect(judgmentEditHref("project","judgment","session")).toBe(
      "/projects/project/judgments/judgment?workspace=records&edit=1&attach=session#edit-judgment");
  });
  it("preserves the selected analytical entry only with its session",()=>{
    expect(judgmentEditHref("project","judgment","session","entry")).toBe(
      "/projects/project/judgments/judgment?workspace=records&edit=1&attach=session&attachEntry=entry#edit-judgment");
    expect(judgmentEditHref("project","judgment",undefined,"entry")).toBe(
      "/projects/project/judgments/judgment?workspace=records&edit=1#edit-judgment");
  });
  it("never enables the editor for a historical revision",()=>{
    expect(judgmentEditRequested("1",true)).toBe(false);
    expect(judgmentEditRequested("1",false)).toBe(true);
    expect(judgmentEditRequested(undefined,false)).toBe(false);
    expect(judgmentEditRequested(["1"],false)).toBe(false);
  });
});
