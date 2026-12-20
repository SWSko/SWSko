import type { RadarProduct } from "@/hooks/useRadarProduct";

const OPTIONS: { id: RadarProduct; label: string; title: string }[] = [
  {
    id: "cappi2km",
    label: "CAPPI 2 km",
    title: "Odrazivosť v hladine 2 km – najlepšie zodpovedá zrážkam, ktoré padajú pri zemi.",
  },
  {
    id: "zmax",
    label: "Maximum",
    title:
      "Najvyššia odrazivosť v celom stĺpci – zvýrazní jadrá búrok a krúpy vo výške, zrážky pri zemi môže nadhodnotiť.",
  },
];

/** Prepínač radarového produktu SHMÚ (CAPPI 2 km / maximum odrazivosti). */
export default function RadarProductToggle({
  value,
  onChange,
  className = "",
}: {
  value: RadarProduct;
  onChange: (p: RadarProduct) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Radarový produkt"
      className={`inline-flex overflow-hidden rounded-full border border-border bg-card/60 text-xs font-medium ${className}`}
    >
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          title={o.title}
          onClick={() => onChange(o.id)}
          className={`px-3 py-1.5 transition-colors ${
            value === o.id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
