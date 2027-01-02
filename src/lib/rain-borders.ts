import type { FeatureCollection, MultiLineString } from "geojson";
import { loadGeo } from "@/lib/geo-cache";
import { outlineOf } from "@/lib/geo-outline";
import { RAIN_BOUNDS } from "@/lib/rain-grid";

/** Vzdialenosť (v stupňoch šírky), do ktorej je hranica suseda vlastne hranicou Slovenska. */
const SAME = 0.06;

/**
 * Hranice susedov bez úseku so Slovenskom. Ten je v inom súbore nakreslený hrubšie, a tak by
 * sa vedľa presného obrysu ukázala druhá čiara.
 */
export function neighbourLines(
  borders: FeatureCollection,
  outline: FeatureCollection<MultiLineString>,
): FeatureCollection<MultiLineString> {
  const cell = (lon: number, lat: number) => `${Math.round(lon / SAME)},${Math.round(lat / SAME)}`;
  const grid = new Map<string, number[][]>();
  for (const f of outline.features)
    for (const line of f.geometry.coordinates)
      for (const p of line) {
        const key = cell(p[0]!, p[1]!);
        const list = grid.get(key);
        if (list) list.push(p);
        else grid.set(key, [p]);
      }
  const shared = ([lon, lat]: number[]) => {
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const q of grid.get(cell(lon! + dx * SAME, lat! + dy * SAME)) ?? [])
          if (Math.hypot((q[0]! - lon!) * 0.66, q[1]! - lat!) < SAME) return true;
    return false;
  };
  const inView = ([lon, lat]: number[]) =>
    lon! > RAIN_BOUNDS.west - 1 &&
    lon! < RAIN_BOUNDS.east + 1 &&
    lat! > RAIN_BOUNDS.south - 1 &&
    lat! < RAIN_BOUNDS.north + 1;
  const out: number[][][] = [];
  for (const f of borders.features) {
    const lines =
      f.geometry.type === "MultiLineString"
        ? f.geometry.coordinates
        : f.geometry.type === "LineString"
          ? [f.geometry.coordinates]
          : [];
    for (const line of lines) {
      const keep = line.map((p) => inView(p) && !shared(p));
      let run: number[][] = [];
      line.forEach((p, i) => {
        // krajný spoločný bod ostáva, aby čiara siahala až k obrysu
        if (keep[i] || (inView(p) && (keep[i - 1] || keep[i + 1]))) run.push(p);
        if (!keep[i] && run.length > 1 && !keep[i + 1]) {
          out.push(run);
          run = [];
        } else if (!keep[i] && !keep[i + 1]) run = [];
      });
      if (run.length > 1) out.push(run);
    }
  }
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: { type: "MultiLineString", coordinates: out },
      },
    ],
  };
}

/** Okresy, obrys Slovenska a hranice susedov pre mapu úhrnu. */
export async function loadRainBorders() {
  const [districts, europe] = await Promise.all([
    loadGeo(),
    loadGeo("/data/europe-borders.geojson?v=2"),
  ]);
  const outline = outlineOf(districts);
  return { districts, outline, neighbours: neighbourLines(europe, outline) };
}
