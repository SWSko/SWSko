/** Legenda rádiolokačnej odrazivosti (dBZ) s farbami, aké má radar na webe SHMÚ. */
import { useT } from "@/i18n";
import MobileCollapse from "@/components/MobileCollapse";
import { DBZ_SCALE_MAX, DBZ_TICKS, dbzCssGradient, dbzHex } from "@/lib/dbz-colors";

const DBZ_MIN_GROUND = 12;

export type RadarBand = {
  color: string;
  from: number;
  to: number;
  dbz: string;
  labelKey: string;
  rate: string;
};

/**
 * Slovný popis pásiem odrazivosti. Radar má plynulý prechod farieb (dbz-colors.ts);
 * `color` je farba stredu pásma a používa ju mapa zrážok po okresoch.
 */
export const RADAR_BANDS: Array<RadarBand & { min: number }> = (
  [
    [0, 15, "map.scale.veryLight", "< 0,5 mm/h"],
    [15, 25, "map.scale.lightRain", "0,5–2 mm/h"],
    [25, 35, "map.scale.moderateRain", "2–7 mm/h"],
    [35, 45, "map.scale.heavyRain", "7–20 mm/h"],
    [45, 50, "map.scale.strongShower", "20–35 mm/h"],
    [50, 55, "map.scale.stormHeavyRain", "35–60 mm/h"],
    [55, 60, "map.scale.strongStorm", "60–100 mm/h"],
    [60, null, "map.scale.extremeCore", "> 100 mm/h"],
  ] as const
).map(([from, to, labelKey, rate]) => ({
  // slabšie echo než 12 dBZ väčšinou na zem nedopadne, okresom sa preto nepočíta
  min: Math.max(from, DBZ_MIN_GROUND),
  from,
  to: to ?? DBZ_SCALE_MAX,
  color: dbzHex(from === 0 ? DBZ_MIN_GROUND : to === null ? DBZ_SCALE_MAX : (from + to) / 2),
  dbz: to === null ? `nad ${from}` : from === 0 ? `pod ${to}` : `${from}–${to}`,
  labelKey,
  rate,
}));

export default function RadarScale({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <section
      className={`rounded-xl border border-border bg-card/40 p-4 ${className}`}
      aria-label={t("map.scale.legendLabel")}
    >
      <h2 className="text-sm font-semibold">{t("map.scale.title")}</h2>

      <div className="mt-3 h-3 w-full rounded-full" style={{ backgroundImage: dbzCssGradient() }} />
      <div className="relative mt-1 h-4 text-[11px] text-muted-foreground" aria-hidden>
        {DBZ_TICKS.map((v) => (
          <span
            key={v}
            className={`absolute ${v ? "-translate-x-1/2" : ""}`}
            style={{ left: `${(v / DBZ_SCALE_MAX) * 100}%` }}
          >
            {v}
          </span>
        ))}
      </div>

      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {RADAR_BANDS.map((b) => (
          <li key={b.dbz} className="flex items-start gap-2 text-xs">
            <span
              className="mt-0.5 h-3 w-6 shrink-0 rounded-sm ring-1 ring-black/20"
              style={{ backgroundImage: dbzCssGradient(b.from, b.to) }}
              aria-hidden
            />
            <span>
              <span className="font-medium">{b.dbz} dBZ</span>{" "}
              <span className="text-muted-foreground">
                ({b.rate}) — {t(b.labelKey as Parameters<typeof t>[0])}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <MobileCollapse className="mt-3">
        <p className="text-xs text-muted-foreground">{t("map.scale.intro")}</p>
        <p className="mt-2 text-xs text-muted-foreground">{t("map.scale.footnote")}</p>
      </MobileCollapse>
    </section>
  );
}
