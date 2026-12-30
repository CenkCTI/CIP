export default function Loading() {
  return <section role="status" aria-busy="true" className="space-y-3 rounded border border-stone-800 p-4">
    <h2 className="text-base font-semibold text-stone-200">Loading Global TechINT</h2>
    <p className="text-sm text-stone-400">Waiting for the requested Node data. Activity and coverage are not yet known.</p>
    <div aria-hidden="true" className="h-2 w-32 animate-pulse rounded bg-amber-500/30 motion-reduce:animate-none"/>
  </section>;
}
