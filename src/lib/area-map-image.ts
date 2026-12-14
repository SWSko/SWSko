import type { FeatureCollection } from "geojson";
import { drawBaseMap, PALETTE, type ImageRenderEnvironment, type Projection } from "@/lib/report-image";
import { drawRegionMap, loadRegionBorders } from "@/lib/radar-image";
import { loadRegionHeatClip, REGION_HEAT_FRAME, type MapArea } from "@/lib/map-area";
import { drawHeatOverlay, type HeatKind, type HeatPointLL, type HeatStops } from "@/lib/heat";

/** Podklad mapy v obrázku podľa výrezu: len Slovensko alebo Slovensko a okolie. */
export async function drawAreaBaseMap(
  ctx: CanvasRenderingContext2D,
  geo: FeatureCollection,
  box: { x: number; y: number; w: number; h: number },
  area: MapArea,
  environment?: ImageRenderEnvironment,
  /** výrez okolia: dáta pod hranicami štátov (napr. plocha) */
  under?: (project: Projection) => void,
): Promise<Projection> {
  if (area === "region")
    return drawRegionMap(ctx, box, geo, await loadRegionBorders(environment), under ?? null);
  return drawBaseMap(ctx, geo, box, () => PALETTE.land);
}

/**
 * Plocha (heat mapa) v obrázku podľa výrezu. Pre Slovensko sa kreslí po podklade
 * (`after`) orezaná na územie SR; pre okolie cez `under` v drawAreaBaseMap – cez
 * celé územie SR, CZ, AT, PL a HU pod hranicami štátov.
 */
export async function heatForArea(
  ctx: CanvasRenderingContext2D,
  area: MapArea,
  geo: FeatureCollection,
  points: HeatPointLL[],
  kind: HeatKind,
  stops?: HeatStops,
): Promise<{ under?: (project: Projection) => void; after: (project: Projection) => void }> {
  if (area !== "region") {
    return { after: (project) => drawHeatOverlay(ctx, geo, project, points, kind, "field", stops) };
  }
  const clip = await loadRegionHeatClip();
  return {
    under: (project) =>
      drawHeatOverlay(ctx, clip, project, points, kind, "field", stops, {
        frame: REGION_HEAT_FRAME,
        outline: geo,
      }),
    after: () => undefined,
  };
}
