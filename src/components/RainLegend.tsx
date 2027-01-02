import { RAIN_SCALE } from "@/lib/rain-grid";

/** Farebná stupnica úhrnu; číslo platí od ľavého okraja farby. */
export function RainLegend() {
  return (
    <div className="mt-3" role="img" aria-label="Stupnica úhrnu zrážok od 0,1 do 300 mm">
      <div className="flex overflow-hidden rounded-sm">
        {RAIN_SCALE.map((s) => (
          <span key={s.mm} className="h-3.5 flex-1" style={{ background: s.color }} />
        ))}
      </div>
      <div className="mt-1 flex text-[10px] tabular-nums text-muted-foreground sm:text-xs">
        {RAIN_SCALE.map((s, i) => (
          <span key={s.mm} className="min-w-0 flex-1 whitespace-nowrap">
            <span className={i % 2 ? "hidden sm:inline" : ""}>
              {String(s.mm).replace(".", ",")}
            </span>
          </span>
        ))}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        úhrn v mm (litre na m²), biela je menej než 0,1 mm
      </p>
    </div>
  );
}
