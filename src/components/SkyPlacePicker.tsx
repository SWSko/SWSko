import { SKY_PLACES, type SkyPlace } from "@/lib/astro";

export function SkyPlacePicker({
  value,
  onChange,
}: {
  value: SkyPlace;
  onChange: (p: SkyPlace) => void;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      Miesto
      <select
        value={value.id}
        onChange={(e) => {
          const next = SKY_PLACES.find((p) => p.id === e.target.value);
          if (next) onChange(next);
        }}
        className="rounded-md border border-border bg-card/60 px-2 py-1 text-xs text-foreground"
      >
        {SKY_PLACES.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}