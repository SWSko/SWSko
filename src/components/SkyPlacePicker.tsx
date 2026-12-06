import { LocateFixed, Loader2 } from "lucide-react";
import { OKRES_SKY_PLACES, SKY_PLACES, findSkyPlace, type SkyPlace } from "@/lib/astro";
import type { SkyPlaceSource } from "@/hooks/useSkyPlace";

const SOURCE_NOTE: Record<SkyPlaceSource, string> = {
  default: "predvolené",
  profile: "podľa okresu v profile",
  saved: "tvoja voľba",
  gps: "podľa polohy zariadenia",
};

export function SkyPlacePicker({
  value,
  onChange,
  source,
  onLocate,
  locating,
  error,
}: {
  value: SkyPlace;
  onChange: (p: SkyPlace) => void;
  source: SkyPlaceSource;
  onLocate: () => void;
  locating: boolean;
  error: string | null;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          Miesto
          <select
            value={value.id}
            onChange={(e) => {
              const next = findSkyPlace(e.target.value);
              if (next) onChange(next);
            }}
            className="max-w-[220px] rounded-md border border-border bg-card/60 px-2 py-1 text-xs text-foreground"
          >
            {value.id === "gps" && <option value="gps">{value.name}</option>}
            <optgroup label="Mestá">
              {SKY_PLACES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Okresy">
              {OKRES_SKY_PLACES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name.replace(/^okres /, "")}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button
          type="button"
          onClick={onLocate}
          disabled={locating}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LocateFixed className="h-3.5 w-3.5" />
          )}
          Moja poloha
        </button>
      </div>
      <p className={`text-[11px] ${error ? "text-destructive" : "text-muted-foreground"}`}>
        {error ?? `Počítané pre: ${value.name} (${SOURCE_NOTE[source]})`}
      </p>
    </div>
  );
}
