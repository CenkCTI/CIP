import type { Figure } from "@/lib/reports/visuals";
export function FigureGallery({ figures }: { figures: Figure[] }) {
  return (
    <>
      {figures.map((f, i) => (
        <figure
          key={i}
          style={{
            textAlign: f.align,
            padding: "1rem",
            overflowWrap: "anywhere",
          }}
        >
          {/* Only canonical, bounded PNG data URIs validated on the server. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={f.data}
            alt={f.alt}
            style={{ display: "inline-block", width: f.width + "%" }}
          />
          <figcaption>
            Figure {i + 1} · {f.caption} — {f.source}
            {!f.include ? " · Internal only" : ""}
          </figcaption>
        </figure>
      ))}
    </>
  );
}
