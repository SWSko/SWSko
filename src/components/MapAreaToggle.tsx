import type { MapArea } from "@/lib/map-area";

/** Prepínač výrezu mapy. Samostatný súbor bez mapovej knižnice, aby ho vedel vykresliť aj server. */
export function MapAreaToggle({
  area,
  onChange,
  className = "mb-2",
  extra,
  only,
}: {
  area: MapArea;
  onChange: (a: MapArea) => void;
  className?: string;
  /** voliteľná ďalšia voľba (napr. Európa na družici); keď je aktívna, ostatné nie sú zvolené */
  extra?: { label: string; active: boolean; onSelect: () => void };
  /** namiesto Slovensko / okolie len jedna voľba s týmto názvom (iné krajiny) */
  only?: string;
}) {
  return (
    <div
      className={`inline-flex rounded-lg border border-border/70 bg-card/60 p-0.5 text-xs ${className}`}
      role="group"
      aria-label="Výrez mapy"
    >
      {(only
        ? ([["sk", only]] as const)
        : ([
            ["sk", "Slovensko"],
            ["region", "Slovensko a okolie"],
          ] as const)
      ).map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={!extra?.active && area === value}
          onClick={() => onChange(value)}
          className={`rounded-md px-3 py-1 font-medium transition-colors ${
            !extra?.active && area === value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {text}
        </button>
      ))}
      {extra ? (
        <button
          type="button"
          aria-pressed={extra.active}
          onClick={extra.onSelect}
          className={`rounded-md px-3 py-1 font-medium transition-colors ${
            extra.active
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {extra.label}
        </button>
      ) : null}
    </div>
  );
}
