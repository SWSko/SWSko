import type { FeatureCollection } from "geojson";
import {
  drawBaseMap,
  PALETTE,
  type ImageRenderEnvironment,
  type Projection,
} from "@/lib/report-image";
import { drawRegionMap, loadRegionBorders } from "@/lib/radar-image";
import type { MapArea } from "@/lib/map-area";

/** Podklad mapy v obrázku podľa výrezu: len Slovensko alebo Slovensko a okolie. */
export async function drawAreaBaseMap(
  ctx: CanvasRenderingContext2D,
  geo: FeatureCollection,
  box: { x: number; y: number; w: number; h: number },
  area: MapArea,
  environment?: ImageRenderEnvironment,
): Promise<Projection> {
  if (area === "region") return drawRegionMap(ctx, box, geo, await loadRegionBorders(environment));
  return drawBaseMap(ctx, geo, box, () => PALETTE.land);
}
