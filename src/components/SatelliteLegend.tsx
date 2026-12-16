import type { SatelliteLayerId } from "@/lib/satellite";

type Swatch = { color: string; label: string };

export const SATELLITE_SWATCHES: Record<
  Exclude<SatelliteLayerId, "ir">,
  { title: string; items: Swatch[] }[]
> = {
  geocolour: [
    {
      title: "Cez deň",
      items: [
        { color: "#f4f6f8", label: "oblačnosť" },
        { color: "#5f7d3a", label: "zem bez oblakov" },
        { color: "#1d3557", label: "voda" },
      ],
    },
    {
      title: "V noci",
      items: [
        { color: "#e6e8eb", label: "vysoká oblačnosť" },
        { color: "#6f9fd8", label: "nízka oblačnosť, hmla" },
        { color: "#f6c945", label: "svetlá miest" },
      ],
    },
  ],
  microphysics: [
    {
      title: "Cez deň (Day Microphysics)",
      items: [
        { color: "#f4b03c", label: "búrka s malými ľadovými časticami (silný výstup)" },
        { color: "#c9343f", label: "ľadové oblaky s veľkými časticami" },
        { color: "#f3ece8", label: "hrubé vodné oblaky, malé kvapky" },
        { color: "#ef9fb4", label: "vodné oblaky, veľké kvapky (mrholenie)" },
        { color: "#4f7f3a", label: "zem bez oblakov" },
        { color: "#1f3170", label: "voda" },
      ],
    },
    {
      title: "V noci (Night Microphysics)",
      items: [
        { color: "#b9f0c0", label: "hmla a nízka oblačnosť" },
        { color: "#a3202c", label: "hrubé vysoké studené oblaky" },
        { color: "#1b1d45", label: "tenké vysoké oblaky (cirry)" },
      ],
    },
  ],
  airmass: [
    {
      title: "Farby",
      items: [
        {
          color: "#c9343f",
          label: "suchý vzduch zo stratosféry, tryskové prúdenie (červenohnedá)",
        },
        { color: "#3f9b4a", label: "teplý vlhký vzduch (zelená)" },
        { color: "#5a4fb4", label: "studený polárny vzduch (fialová, modrá)" },
        { color: "#f2f2f2", label: "hrubá vysoká oblačnosť" },
      ],
    },
  ],
  convection: [
    {
      title: "Farby",
      items: [
        { color: "#ffe23d", label: "silná búrka (silné výstupné prúdy)" },
        { color: "#e4572e", label: "hrubá oblačnosť so zrážkami" },
        { color: "#8a2f7a", label: "tenká vysoká oblačnosť" },
        { color: "#3f6fb0", label: "zem bez oblakov" },
      ],
    },
  ],
};

const IR_TICKS = [-80, -60, -30, 0, 30];
const IR_MIN = -80;
const IR_MAX = 30;

/** Legenda pre zvolenú vrstvu družicových snímok. */
export default function SatelliteLegend({
  layer,
  night = false,
}: {
  layer: SatelliteLayerId;
  /** pri mikrofyzike: zobrazená je nočná verzia */
  night?: boolean;
}) {
  if (layer === "ir") {
    return (
      <div className="mb-3 rounded-lg border border-border/70 bg-card/60 px-3 py-2 text-xs">
        <div className="mb-1 flex justify-between font-medium">
          <span>Teplota vrcholu oblakov / povrchu</span>
          <span className="text-muted-foreground">°C</span>
        </div>
        <div
          className="h-3 w-full rounded"
          style={{ background: "linear-gradient(to right, #ffffff, #000000)" }}
        />
        <div className="relative mt-1 h-4 text-[10px] text-muted-foreground">
          {IR_TICKS.map((t) => (
            <span
              key={t}
              className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
              style={{ left: `${((t - IR_MIN) / (IR_MAX - IR_MIN)) * 100}%` }}
            >
              {t}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap justify-between gap-x-3 text-[11px] text-muted-foreground">
          <span>biela = vysoké, studené oblaky (búrky)</span>
          <span>čierna = teplý povrch</span>
        </div>
      </div>
    );
  }
  return (
    <div className="mb-3 flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-border/70 bg-card/60 px-3 py-2 text-xs">
      {SATELLITE_SWATCHES[layer]
        .filter((_g, i) => layer !== "microphysics" || i === (night ? 1 : 0))
        .map((g) => (
          <div key={g.title}>
            <div className="mb-1 font-medium">{g.title}</div>
            <ul className="flex flex-wrap gap-x-3 gap-y-1">
              {g.items.map((s) => (
                <li
                  key={s.label}
                  className="inline-flex items-center gap-1.5 text-muted-foreground"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm border border-border/60"
                    style={{ background: s.color }}
                  />
                  {s.label}
                </li>
              ))}
            </ul>
          </div>
        ))}
    </div>
  );
}
