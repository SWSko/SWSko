import type { MapArea } from "@/lib/map-area";

/** Prepínač výrezu mapy. Samostatný súbor bez mapovej knižnice, aby ho vedel vykresliť aj server. */
export function MapAreaToggle({ area, onChange, className = "mb-2" }: { area: MapArea; onChange: (a: MapArea) => void; className?: string }) {
  return (
    <div className={`inline-flex rounded-lg border border-border/70 bg-card/60 p-0.5 text-xs ${className}`} role="group" aria-label="Výrez mapy">
      {(
        [
          ["sk", "Slovensko"],
          ["region", "Slovensko a okolie"],
        ] as const
      ).map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={area === value}
          onClick={() => onChange(value)}
          className={`rounded-md px-3 py-1 font-medium transition-colors ${
            area === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
