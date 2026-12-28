import {render,screen,cleanup} from "@testing-library/react";
import {afterEach,it,expect} from "vitest";
import {GlobalControls,globalSection,parseGlobalView} from "./global-controls";
afterEach(cleanup);
it("allowlists views and maps legacy malware fragment",()=>{expect(parseGlobalView("bad")).toBe("overview");expect(globalSection("#malware-ioc")).toBe("threats");});
it("preserves view and range across navigation",()=>{render(<GlobalControls range="7d" view="sources"/>);expect(screen.getByRole("link",{name:"Data Sources"})).toHaveAttribute("aria-current","page");expect(screen.getByRole("link",{name:"30D"})).toHaveAttribute("href","/techint/global?view=sources&range=30d");expect(screen.getByRole("link",{name:"Discovery"})).toHaveAttribute("href","/techint/global?view=discovery&range=7d");});
it("renders seven workspace links even when unavailable",()=>{render(<GlobalControls range="24h" unavailable/>);expect(screen.getByRole("navigation",{name:"Global intelligence sections"}).querySelectorAll("a")).toHaveLength(7);});

it("preserves validated subsection and source filter across range changes",()=>{render(<GlobalControls range="7d" view="threats" rangeParams="&source=THREATFOX&q=example.org"/>);expect(screen.getByRole("link",{name:"30D"})).toHaveAttribute("href","/techint/global?view=threats&range=30d&source=THREATFOX&q=example.org");});
