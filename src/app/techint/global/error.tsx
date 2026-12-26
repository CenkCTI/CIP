"use client";
export default function GlobalTechintError({ reset }: { reset: () => void }) {
  return <section role="alert" className="space-y-3 rounded border border-amber-900/60 bg-amber-950/20 p-4">
    <h2 className="text-base font-semibold text-stone-200">Global TechINT could not be displayed</h2>
    <p className="text-sm text-stone-400">The requested data or view is unavailable. This does not indicate zero activity.</p>
    <button type="button" onClick={reset} className="rounded border border-stone-700 px-3 py-2 text-sm text-amber-300">Try again</button>
  </section>;
}
