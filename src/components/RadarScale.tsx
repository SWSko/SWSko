/** Legenda rádiolokačnej odrazivosti (dBZ) pre radarovú mozaiku SHMÚ. */
import { useT } from "@/i18n";
import MobileCollapse from "@/components/MobileCollapse";

type Band = {
  color: string;
  dbz: string;
  labelKey: string;
  rate: string;
};

const BANDS: Band[] = [
  { color: "#9ad3f0", dbz: "12–15", labelKey: "map.scale.veryLight", rate: "< 0,5 mm/h" },
  { color: "#4aa8e0", dbz: "15–25", labelKey: "map.scale.lightRain", rate: "0,5–2 mm/h" },
  { color: "#2f7fd1", dbz: "25–35", labelKey: "map.scale.moderateRain", rate: "2–7 mm/h" },
  { color: "#3fbf5f", dbz: "35–45", labelKey: "map.scale.heavyRain", rate: "7–20 mm/h" },
  { color: "#f2d13c", dbz: "45–50", labelKey: "map.scale.strongShower", rate: "20–35 mm/h" },
  { color: "#f08a2c", dbz: "50–55", labelKey: "map.scale.stormHeavyRain", rate: "35–60 mm/h" },
  { color: "#e0392b", dbz: "55–60", labelKey: "map.scale.strongStorm", rate: "60–100 mm/h" },
  { color: "#b028c8", dbz: "nad 60", labelKey: "map.scale.extremeCore", rate: "> 100 mm/h" },
];

export default function RadarScale({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <section
      className={`rounded-xl border border-border bg-card/40 p-4 ${className}`}
      aria-label={t("map.scale.legendLabel")}
    >
      <h2 className="text-sm font-semibold">{t("map.scale.title")}</h2>

      <div
        className="mt-3 h-3 w-full rounded-full"
        style={{
          backgroundImage: `linear-gradient(to right, ${BANDS.map((b) => b.color).join(", ")})`,
        }}
      />

      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {BANDS.map((b) => (
          <li key={b.dbz} className="flex items-start gap-2 text-xs">
            <span
              className="mt-0.5 h-3 w-3 shrink-0 rounded-sm ring-1 ring-black/20"
              style={{ backgroundColor: b.color }}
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
