// Browser-safe model identities. Keep provider IDs distinct: ICON-EU is not ICON Global.
export const UPPER_MODELS = ["gfs", "icon", "icon-eu", "harmonie"] as const;
export type UpperModel = (typeof UPPER_MODELS)[number];
export const UPPER_MODEL_LABEL: Record<UpperModel, string> = {
  gfs: "GFS", icon: "ICON", "icon-eu": "ICON-EU", harmonie: "HARMONIE",
};
export const UPPER_MODEL_CONFIG: Record<UpperModel, { providerId: string; step: number; north: number }> = {
  gfs: { providerId: "gfs_global", step: 2, north: 72 },
  icon: { providerId: "icon_global", step: 1, north: 72 },
  "icon-eu": { providerId: "icon_eu", step: 1, north: 71 },
  harmonie: { providerId: "knmi_harmonie_arome_europe", step: 1, north: 72 },
};

// KNMI's domain is a rotated grid, not a geographic rectangle. Source:
// open-meteo Sources/App/Knmi/KnmiDomain.swift and Domains/RotatedLatLon.swift.
function rotatedPoint(lat: number, lon: number) {
  const rad = Math.PI / 180, theta = 55 * rad, phi = -8 * rad;
  const x = Math.cos(lon * rad) * Math.cos(lat * rad);
  const y = Math.sin(lon * rad) * Math.cos(lat * rad);
  const z = Math.sin(lat * rad);
  const rx = Math.cos(theta) * Math.cos(phi) * x + Math.cos(theta) * Math.sin(phi) * y + Math.sin(theta) * z;
  const ry = -Math.sin(phi) * x + Math.cos(phi) * y;
  const rz = -Math.sin(theta) * Math.cos(phi) * x - Math.sin(theta) * Math.sin(phi) * y + Math.cos(theta) * z;
  return { x: -Math.atan2(ry, rx) / rad, y: -Math.asin(Math.max(-1, Math.min(1, rz))) / rad };
}
const KNMI_SW = rotatedPoint(39.740627, -25.162262);
const KNMI_NE = rotatedPoint(62.619324, 38.75702);

export function supportsUpperPoint(model: UpperModel, lat: number, lon: number): boolean {
  if (model !== "harmonie") return true;
  const p = rotatedPoint(lat, lon);
  // Stay inside the outer grid cells; never let an unsupported point fail a whole batch.
  return p.x > Math.min(KNMI_SW.x, KNMI_NE.x) && p.x < Math.max(KNMI_SW.x, KNMI_NE.x)
    && p.y > Math.min(KNMI_SW.y, KNMI_NE.y) && p.y < Math.max(KNMI_SW.y, KNMI_NE.y);
}