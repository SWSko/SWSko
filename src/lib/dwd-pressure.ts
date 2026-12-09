/**
 * Tlak pri zemi (izobary) z verejnej WMS služby DWD – model ICON 0,25°.
 * Nový beh každých 6 hodín, predpoveď po hodinách; obrázok je priehľadný PNG.
 */
export const DWD_WMS = "https://maps.dwd.de/geoserver/dwd/wms";
export const DWD_PRESSURE_LAYER = "dwd:Icon_reg025_fd_sl_PMSL";

/** Kroky predpovede v hodinách od aktuálnej hodiny. */
export const PRESSURE_STEPS = [0, 3, 6, 12, 18, 24, 36, 48] as const;

/** Čas platnosti (ISO, celá hodina UTC) pre krok predpovede. */
export function pressureTime(offsetHours: number, now = Date.now()): string {
  const hour = Math.floor(now / 3_600_000) * 3_600_000;
  return new Date(hour + offsetHours * 3_600_000).toISOString();
}

const R = 6378137;
const HALF = Math.PI * R;

/** GetMap pre výrez v normalizovaných mercatorových súradniciach (0–1). */
export function pressureImageUrl(
  box: { x0: number; y0: number; x1: number; y1: number },
  time: string,
  width: number,
  height: number,
): string {
  const toX = (n: number) => (n * 2 - 1) * HALF;
  const toY = (n: number) => (1 - n * 2) * HALF;
  const params = new URLSearchParams({
    service: "WMS",
    version: "1.3.0",
    request: "GetMap",
    layers: DWD_PRESSURE_LAYER,
    styles: "",
    crs: "EPSG:3857",
    bbox: [toX(box.x0), toY(box.y1), toX(box.x1), toY(box.y0)].map((v) => v.toFixed(0)).join(","),
    width: String(Math.round(width)),
    height: String(Math.round(height)),
    format: "image/png",
    transparent: "true",
    time,
  });
  return `${DWD_WMS}?${params.toString()}`;
}
