import { useEffect, useRef } from "react";
import { useExportOptions, useHeatMode, type HeatKind } from "@/lib/heat";

/**
 * Voľby stiahnutého obrázka: plocha / body, hodnoty na mape a top stanice.
 * Pri zmene zavolá `onChange`, aby sa náhľad prekreslil.
 */
export default function ExportOptions({
  kind,
  onChange,
  topLabel = "Top stanice pod mapou",
  simple = false,
}: {
  kind: HeatKind;
  onChange: () => void;
  topLabel?: string;
  /** Len voľba Body / Hustota (hlásenia, blesky). */
  simple?: boolean;
}) {
  const [heat, setHeat] = useHeatMode(kind);
  const [opts, setOpts] = useExportOptions();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onChange();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heat, opts.showValues, opts.showTop]);

  const chip = (on: boolean) =>
    `min-h-9 rounded-full border px-3 text-xs font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/60"}`;

  if (simple) {
    return (
      <div className="flex flex-wrap gap-2" role="group" aria-label="Možnosti obrázka">
        <button
          type="button"
          aria-pressed={!heat}
          className={chip(!heat)}
          onClick={() => setHeat(false)}
        >
          Body
        </button>
        <button
          type="button"
          aria-pressed={heat}
          className={chip(heat)}
          onClick={() => setHeat(true)}
        >
          Hustota
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Možnosti obrázka">
      <button
        type="button"
        aria-pressed={!heat}
        className={chip(!heat)}
        onClick={() => setHeat(false)}
      >
        Body
      </button>
      <button
        type="button"
        aria-pressed={heat && !opts.showValues}
        className={chip(heat && !opts.showValues)}
        onClick={() => {
          setHeat(true);
          setOpts({ showValues: false });
        }}
      >
        Len plocha
      </button>
      <button
        type="button"
        aria-pressed={heat && opts.showValues}
        className={chip(heat && opts.showValues)}
        onClick={() => {
          setHeat(true);
          setOpts({ showValues: true });
        }}
      >
        Plocha + hodnoty
      </button>
      <label className="ml-1 inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={opts.showTop}
          onChange={(e) => setOpts({ showTop: e.target.checked })}
          className="h-4 w-4 accent-[var(--primary)]"
        />
        {topLabel}
      </label>
    </div>
  );
}
