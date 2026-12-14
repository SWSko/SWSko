import { useMemo } from "react";
import { Compass } from "lucide-react";
import StationValueMap, {
  type LegendItem,
  type StationMapPoint,
} from "@/components/StationValueMap";
import { useSkObservations } from "@/hooks/useSkObservations";
import { dirLabel, validDir } from "@/lib/wind-dir";
import { toKmh } from "@/lib/wind-constants";
import { hhmmLocal } from "@/lib/station-map-format";
import { useT } from "@/i18n";
import StationMapImageExport from "@/components/StationMapImageExport";
import type { StationImagePoint, StationImageSpec } from "@/lib/station-map-image";

/** Farebná škála priemernej rýchlosti vetra (km/h). */
const SPEED_SCALE: Array<[max: number, color: string]> = [
  [10, "#94a3b8"],
  [20, "#38bdf8"],
  [30, "#34d399"],
  [40, "#fbbf24"],
  [55, "#fb923c"],
  [Infinity, "#ef4444"],
];

function windSpeedColor(kmh: number): string {
  return SPEED_SCALE.find(([max]) => kmh < max)![1];
}

const LEGEND: LegendItem[] = [
  { color: SPEED_SCALE[0]![1], label: "do 10 km/h" },
  { color: SPEED_SCALE[1]![1], label: "10–20 km/h" },
  { color: SPEED_SCALE[2]![1], label: "20–30 km/h" },
  { color: SPEED_SCALE[3]![1], label: "30–40 km/h" },
  { color: SPEED_SCALE[4]![1], label: "40–55 km/h" },
  { color: SPEED_SCALE[5]![1], label: "nad 55 km/h" },
];

/** Pod touto rýchlosťou (m/s) je smer nespoľahlivý – bezvetrie. */
const CALM_MS = 0.5;

/** Šípka ukazujúca, KAM vietor fúka; dĺžka a farba podľa rýchlosti. */
function arrowHtml(deg: number, kmh: number, color: string): string {
  const rot = (deg + 180) % 360;
  const len = Math.min(22, 12 + kmh / 4);
  return `<span style="display:inline-flex;align-items:center;gap:1px;white-space:nowrap"><svg width="22" height="22" viewBox="-11 -11 22 22" style="transform:rotate(${rot}deg)" aria-hidden="true"><line x1="0" y1="${len / 2}" x2="0" y2="${-len / 2 + 4}" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/><path d="M0 ${-len / 2 - 1} L4.5 ${-len / 2 + 6} L0 ${-len / 2 + 4} L-4.5 ${-len / 2 + 6} Z" fill="${color}" stroke="rgba(0,0,0,.55)" stroke-width=".6"/></svg><span style="color:${color};font-weight:700;font-size:11px">${kmh}</span></span>`;
}

/** Prevládajúci smer vetra – vektorový priemer staníc s vetrom. */
function prevailing(list: { dir: number; ms: number }[]): number | null {
  let x = 0;
  let y = 0;
  for (const { dir, ms } of list) {
    x += Math.sin((dir * Math.PI) / 180) * ms;
    y += Math.cos((dir * Math.PI) / 180) * ms;
  }
  if (!list.length || Math.hypot(x, y) < 0.3 * list.length) return null;
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

/** Mapa aktuálneho smeru a priemernej rýchlosti vetra na staniciach SHMÚ. */
export default function WindDirectionMap() {
  const t = useT();
  const { data, isPending } = useSkObservations();

  const { points, main, imgPoints } = useMemo(() => {
    const out: StationMapPoint[] = [];
    const img: StationImagePoint[] = [];
    const vectors: { dir: number; ms: number }[] = [];
    for (const r of data ?? []) {
      if (r.source !== "SHMÚ" || typeof r.lat !== "number" || typeof r.lon !== "number") continue;
      if (typeof r.wind !== "number" || !Number.isFinite(r.wind)) continue;
      const kmh = toKmh(r.wind);
      const gust =
        typeof r.gust === "number" ? ` · ${t("map.winddir.gust")} ${toKmh(r.gust)} km/h` : "";
      const time = hhmmLocal(r.obsTime);
      if (r.wind < CALM_MS || !validDir(r.windDir)) {
        out.push({
          id: r.id,
          name: r.name,
          lat: r.lat,
          lon: r.lon,
          color: SPEED_SCALE[0]![1],
          html: `<span style="color:${SPEED_SCALE[0]![1]};font-weight:700;font-size:13px">○</span>`,
          value: t("map.winddir.calm"),
          sub: `${kmh} km/h${gust} · ${time}`,
          priority: 0,
        });
        img.push({ lat: r.lat, lon: r.lon, text: "○", color: SPEED_SCALE[0]![1], priority: 0 });
        continue;
      }
      const color = windSpeedColor(kmh);
      vectors.push({ dir: r.windDir, ms: r.wind });
      out.push({
        id: r.id,
        name: r.name,
        lat: r.lat,
        lon: r.lon,
        color,
        html: arrowHtml(r.windDir, kmh, color),
        value: `${dirLabel(r.windDir)} · ${kmh} km/h`,
        sub: `${Math.round(r.windDir)}°${gust} · ${time}`,
        priority: kmh,
      });
      img.push({ lat: r.lat, lon: r.lon, text: String(kmh), color, dir: r.windDir, priority: kmh });
    }
    return { points: out, main: prevailing(vectors), imgPoints: img };
  }, [data, t]);

  const spec = useMemo<StationImageSpec | null>(() => {
    if (!points.length) return null;
    const top = points
      .filter((p) => (p.priority ?? 0) > 0)
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
      .slice(0, 6);
    const strongest = top[0];
    return {
      header: "Smer a rýchlosť vetra na staniciach SHMÚ",
      title: "Smer vetra",
      subtitle: [
        main != null
          ? t("map.winddir.prevailing", { dir: dirLabel(main) })
          : t("map.winddir.variable"),
        strongest ? `najsilnejší ${strongest.value} · ${strongest.name}` : null,
      ]
        .filter(Boolean)
        .join("   ·   "),
      accent: strongest?.color ?? "#38bdf8",
      points: imgPoints,
      legend: LEGEND,
      legendTitle: t("map.winddir.legend"),
      cardsTitle: top.length ? "Najsilnejší priemerný vietor" : undefined,
      cards: top.map((p) => ({ name: p.name, value: p.value, color: p.color })),
      filename: "sws-smer-vetra",
    };
  }, [points, imgPoints, main, t]);

  return (
    <StationValueMap
      points={points}
      loading={isPending}
      empty={t("map.winddir.empty")}
      legend={LEGEND}
      legendTitle={t("map.winddir.legend")}
      iconSize={[44, 24]}
      exportButton={<StationMapImageExport spec={spec} dialogTitle="Smer vetra ako obrázok" />}
      footer={
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Compass className="h-3.5 w-3.5 text-primary" />
          {main != null
            ? t("map.winddir.prevailing", { dir: dirLabel(main) })
            : t("map.winddir.variable")}
        </p>
      }
    />
  );
}
