import type { FeatureCollection } from "geojson";
import {
  drawBaseMap,
  PALETTE,
  type ImageRenderEnvironment,
  type Projection,
} from "@/lib/report-image";
import { drawRegionMap, loadRegionBorders } from "@/lib/radar-image";
import {
  loadRegionHeatClip,
  REGION_HEAT_FRAME,
  REGION_HEAT_MAX_KM,
  type MapArea,
} from "@/lib/map-area";
import { drawHeatOverlay, type HeatKind, type HeatPointLL, type HeatStops } from "@/lib/heat";

/** Podklad mapy v obrázku podľa výrezu: len Slovensko alebo Slovensko a okolie. */
export async function drawAreaBaseMap(
  ctx: CanvasRenderingContext2D,
  geo: FeatureCollection,
  box: { x: number; y: number; w: number; h: number },
  area: MapArea,
  environment?: ImageRenderEnvironment,
  /** výrez okolia: dáta pod hranicami štátov (plocha) */
  under?: (project: Projection) => void,
): Promise<Projection> {
  if (area === "region")
    return drawRegionMap(ctx, box, geo, await loadRegionBorders(environment), under ?? null);
  return drawBaseMap(ctx, geo, box, () => PALETTE.land);
}

/**
 * Podklad mapy aj s plochou (heat mapou) podľa výrezu: pre Slovensko orezaná na SR,
 * pre okolie cez celé územie SR, CZ, AT, PL a HU pod hranicami štátov.
 */
export async function drawAreaHeatMap(
  ctx: CanvasRenderingContext2D,
  geo: FeatureCollection,
  box: { x: number; y: number; w: number; h: number },
  area: MapArea,
  heat: { points: HeatPointLL[]; kind: HeatKind; stops?: HeatStops } | null,
): Promise<Projection> {
  if (!heat) return drawAreaBaseMap(ctx, geo, box, area);
  if (area === "region") {
    const clip = await loadRegionHeatClip();
    return drawAreaBaseMap(ctx, geo, box, area, undefined, (project) =>
      drawHeatOverlay(ctx, clip, project, heat.points, heat.kind, "field", heat.stops, {
        frame: REGION_HEAT_FRAME,
        maxKm: REGION_HEAT_MAX_KM,
        outline: geo,
      }),
    );
  }
  const project = await drawAreaBaseMap(ctx, geo, box, area);
  drawHeatOverlay(ctx, geo, project, heat.points, heat.kind, "field", heat.stops);
  return project;
}
