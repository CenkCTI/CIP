import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GlobalControls, globalSection } from "./global-controls";

afterEach(() => { cleanup(); window.history.replaceState(null,"","/"); });
describe("Global controls", () => {
  it("normalizes unknown fragments", () => {
    expect(globalSection("#sources")).toBe("sources");
    expect(globalSection("#unknown")).toBe("overview");
  });
  it("preserves selected section when changing range", () => {
    window.history.replaceState(null,"","/#discovery");
    render(<GlobalControls range="7d"/>);
    expect(screen.getByRole("link",{name:"Discovery"})).toHaveAttribute("aria-current","location");
    expect(screen.getByRole("link",{name:"7D"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"30D"})).toHaveAttribute("href","/techint/global?range=30d#discovery");
    window.history.replaceState(null,"","/#sources");
    fireEvent(window,new Event("hashchange"));
    expect(screen.getByRole("link",{name:"Sources"})).toHaveAttribute("aria-current","location");
  });
  it("orders section links in rendered page order",()=>{
    render(<GlobalControls range="24h"/>);
    const nav=screen.getByRole("navigation",{name:"Global intelligence sections"});
    expect(Array.from(nav.querySelectorAll("a")).map(a=>a.getAttribute("href"))).toEqual(["#overview","#vulnerabilities","#malware-ioc","#infrastructure","#sources","#discovery","#changes"]);
  });
  it("keeps range selection available during degraded mode", () => {
    render(<GlobalControls range="24h" unavailable/>);
    expect(screen.queryByRole("navigation",{name:"Global intelligence sections"})).not.toBeInTheDocument();
    expect(screen.getByRole("link",{name:"7D"})).toHaveAttribute("href","/techint/global?range=7d");
  });
});

it("provides a stable return target and review guidance only when data is accessible",()=>{
  const {container,rerender}=render(<GlobalControls range="7d"/>);
  expect(container.querySelector("#global-controls")).not.toBeNull();
  expect(screen.getByText(/check source coverage before drawing conclusions/)).toBeInTheDocument();
  rerender(<GlobalControls range="7d" unavailable/>);
  expect(screen.queryByText(/check source coverage before drawing conclusions/)).not.toBeInTheDocument();
});
