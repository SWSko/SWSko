import { Hash } from "lucide-react";
import { useHeatMode, useMapValues, type HeatKind } from "@/lib/heat";

/** Prepínač „Body / Plocha" nad mapou. */
export function HeatToggle({
  on,
  onChange,
  labels = ["Body", "Plocha"],
  withValues = false,
  className = "",
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  labels?: [string, string];
  /** Pri ploche ponúkne vypnutie čísel staníc (vietor, teplota). */
  withValues?: boolean;
  className?: string;
}) {
  const [values, setValues] = useMapValues();
  return (
    <div className={`mb-2 flex flex-wrap items-center justify-end gap-1.5 ${className}`}>
      <div
        role="group"
        aria-label="Spôsob zobrazenia"
        className="flex overflow-hidden rounded-full border border-border/70 bg-card/60 text-xs font-semibold"
      >
        {[false, true].map((v) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={on === v}
            onClick={() => onChange(v)}
            className={`min-h-8 px-2.5 sm:min-h-9 sm:px-3 ${on === v ? "bg-primary text-primary-foreground" : "text-foreground"}`}
          >
            {labels[v ? 1 : 0]}
          </button>
        ))}
      </div>
      {withValues && on ? (
        <button
          type="button"
          aria-pressed={values}
          onClick={() => setValues(!values)}
          title={values ? "Skryť hodnoty staníc" : "Zobraziť hodnoty staníc"}
          className={`inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold sm:min-h-9 sm:px-3 ${
            values
              ? "border-primary/60 bg-primary text-primary-foreground"
              : "border-border/70 bg-card/60 text-foreground"
          }`}
        >
          <Hash className="h-3.5 w-3.5" />
          Hodnoty
        </button>
      ) : null}
    </div>
  );
}

/** Prepínač napojený na zdieľaný stav – pre rodičov máp, ktoré vypĺňajú celý box (teplota). */
export function HeatModeToggle({
  kind,
  ...rest
}: { kind: HeatKind } & Omit<Parameters<typeof HeatToggle>[0], "on" | "onChange">) {
  const [on, setOn] = useHeatMode(kind);
  return <HeatToggle on={on} onChange={setOn} {...rest} />;
}
