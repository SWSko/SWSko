import { JAV_STYLE } from "@/lib/jav-style";
import { PRECIP_LEVELS, type PrecipLevel } from "@/lib/precip-field";
import { WIND_LEVEL_COLOR, WIND_LEVELS, toKmh } from "@/lib/wind-constants";

/** Malá ukážka okresu vyfarbeného javom — presne ako na mape hlásení. */
function DistrictSample({ colors }: { colors: string[] }) {
  const id = `legend-stripes-${colors.map((c) => c.replace("#", "")).join("-")}`;
  return (
    <svg viewBox="0 0 64 40" className="h-10 w-16 shrink-0" aria-hidden="true">
      <defs>
        <pattern id={id} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="18" height="18" fill={colors[0]} />
          {colors.slice(1, 5).map((c, i) => (
            <rect key={c + i} x={5 + i * 4} width="3" height="18" fill={c} opacity="0.6" />
          ))}
        </pattern>
      </defs>
      <path
        d="M4 12 L20 4 L44 6 L60 16 L54 34 L28 36 L8 28 Z"
        fill={colors.length > 1 ? `url(#${id})` : colors[0]}
        fillOpacity="0.8"
        stroke="#ffffff"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function Pin({ emoji, color, count }: { emoji: string; color: string; count?: number }) {
  return (
    <span
      className="relative inline-flex h-7 w-7 items-center justify-center rounded-full text-sm"
      style={{ background: color, boxShadow: "0 0 0 2px rgba(255,255,255,0.5)" }}
    >
      {emoji}
      {count ? (
        <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-background px-1 text-[10px] font-bold text-foreground ring-1 ring-border">
          {count}
        </span>
      ) : null}
    </span>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card/60 p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {note ? <p className="mt-1 text-xs text-muted-foreground">{note}</p> : null}
      <div className="mt-3">{children}</div>
    </div>
  );
}

/** Vzorové ukážky toho, ako jednotlivé javy vyzerajú na mapách. */
export default function MapLegendGuide() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card
        title="Hlásenia — farby javov"
        note="Okres sa vyfarbí podľa javu, značka ukazuje emoji a počet hlásení."
      >
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
          {Object.entries(JAV_STYLE).map(([name, s]) => (
            <span key={name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px]"
                style={{ background: s.color, boxShadow: "0 0 0 1px rgba(255,255,255,0.4)" }}
              >
                {s.emoji}
              </span>
              <span className="truncate">{name}</span>
            </span>
          ))}
        </div>
      </Card>

      <Card
        title="Ako vyzerá okres na mape hlásení"
        note="Pri viacerých javoch v jednom okrese sa cez dominantnú farbu prekreslia tenké pruhy ostatných javov."
      >
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <DistrictSample colors={[JAV_STYLE["Búrka"].color]} />
            <div className="text-xs text-muted-foreground">
              Jeden jav — celý okres vo farbe javu (tu Búrka).
            </div>
          </div>
          <div className="flex items-center gap-3">
            <DistrictSample
              colors={[JAV_STYLE["Búrka"].color, JAV_STYLE["Dážď"].color, JAV_STYLE["Silný vietor"].color]}
            />
            <div className="text-xs text-muted-foreground">
              Viac javov — podklad dominantného javu a pruhy ostatných.
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Pin emoji="⛈️" color={JAV_STYLE["Búrka"].color} />
              <Pin emoji="🌧️" color={JAV_STYLE["Dážď"].color} count={4} />
            </span>
            <div className="text-xs text-muted-foreground">
              Značka s emoji javu; číslo je počet hlásení v okolí.
            </div>
          </div>
        </div>
      </Card>

      <Card title="Zrážky — intenzita dažďa" note="Radarová odrazivosť premietnutá do farebných pásiem.">
        <ul className="space-y-1.5">
          {(Object.keys(PRECIP_LEVELS) as unknown as PrecipLevel[]).map((lvl) => {
            const l = PRECIP_LEVELS[lvl];
            return (
              <li key={lvl} className="flex items-center gap-2 text-xs">
                <span
                  className="inline-block h-4 w-8 shrink-0 rounded"
                  style={{ background: l.color, opacity: 0.85 }}
                />
                <span className="text-foreground/90">{l.label}</span>
                <span className="ml-auto text-muted-foreground">{l.dbz}</span>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="Vietor — nárazy" note="Farba bodu na mape vetra podľa sily nárazu.">
        <ul className="space-y-1.5">
          {(
            [
              ["report", `${toKmh(WIND_LEVELS.report)}–${toKmh(WIND_LEVELS.warning) - 1} km/h`, "Vyznačené na mape, vzniká hlásenie"],
              ["warning", `${toKmh(WIND_LEVELS.warning)}–${toKmh(WIND_LEVELS.danger) - 1} km/h`, "Hlásenie + upozornenie a push"],
              ["danger", `nad ${toKmh(WIND_LEVELS.danger)} km/h`, "Najvyššia závažnosť"],
            ] as const
          ).map(([lvl, range, desc]) => (
            <li key={lvl} className="flex items-center gap-2 text-xs">
              <span
                className="inline-block h-4 w-4 shrink-0 rounded-full"
                style={{ background: WIND_LEVEL_COLOR[lvl], boxShadow: "0 0 0 1px rgba(255,255,255,0.4)" }}
              />
              <span className="font-medium text-foreground/90">{range}</span>
              <span className="ml-auto text-right text-muted-foreground">{desc}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Blesky" note="Body sú jednotlivé výboje, kruh je búrková bunka.">
        <ul className="space-y-1.5 text-xs">
          <li className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 shrink-0 rounded-full"
              style={{ background: "#facc15", boxShadow: "0 0 0 2px #ffffff" }}
            />
            <span className="text-muted-foreground">Čerstvý výboj (do 1 minúty) — biely okraj</span>
          </li>
          <li className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 shrink-0 rounded-full"
              style={{ background: "#facc15", boxShadow: "0 0 0 2px #fde047", opacity: 0.7 }}
            />
            <span className="text-muted-foreground">Starší výboj — postupne bledne (okno 15 minút)</span>
          </li>
          <li className="flex items-center gap-2">
            <span
              className="inline-block h-5 w-5 shrink-0 rounded-full border-2"
              style={{ borderColor: "#fbbf24", background: "#eab30855" }}
            />
            <span className="text-muted-foreground">Zhluk výbojov — búrková bunka</span>
          </li>
          <li className="flex items-center gap-2">
            <span
              className="inline-block h-5 w-5 shrink-0 rounded-full border-2"
              style={{ borderColor: "#fbbf24", background: "#f59e0b99" }}
            />
            <span className="text-muted-foreground">
              Silná bunka — vzniká automatické hlásenie o búrke
            </span>
          </li>
        </ul>
      </Card>

      <Card title="Teploty" note="Na mape teplôt je pri každej stanici popiska s nameranou hodnotou.">
        <div className="flex flex-wrap items-center gap-2">
          {[
            ["#3b82f6", "-6 °C"],
            ["#38bdf8", "4 °C"],
            ["#22c55e", "14 °C"],
            ["#f59e0b", "26 °C"],
            ["#ef4444", "35 °C"],
          ].map(([c, t]) => (
            <span
              key={t}
              className="rounded-md px-2 py-1 text-xs font-bold text-white"
              style={{ background: c }}
            >
              {t}
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
}
