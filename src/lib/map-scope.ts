/** Oblasť zobrazenia máp: Slovensko, Stredná Európa (SK+CZ+AT), celá Európa. */
export type MapScope = "SK" | "CE" | "EU";

export const MAP_SCOPES: MapScope[] = ["SK", "CE", "EU"];

export function isMapScope(v: unknown): v is MapScope {
  return v === "SK" || v === "CE" || v === "EU";
}

/** Rámec, do ktorého sa mapa zmestí, a rámec pre zber bleskov. */
export const SCOPE_BBOX: Record<
  MapScope,
  { minLat: number; maxLat: number; minLon: number; maxLon: number }
> = {
  SK: { minLat: 47.4, maxLat: 49.8, minLon: 16.5, maxLon: 22.8 },
  CE: { minLat: 45.8, maxLat: 51.6, minLon: 8.8, maxLon: 22.9 },
  EU: { minLat: 34, maxLat: 71.5, minLon: -12, maxLon: 45 },
};

/** Hranice, ktoré sa na mape vykresľujú pre danú oblasť. */
export const SCOPE_GEO: Record<MapScope, { districts: string[]; outlines: string[] }> = {
  SK: { districts: ["/data/sk-districts.geojson"], outlines: ["/data/sk-outline.geojson"] },
  CE: {
    districts: [
      "/data/sk-districts.geojson",
      "/data/cz-districts.geojson",
      "/data/at-districts.geojson",
    ],
    outlines: ["/data/sk-outline.geojson", "/data/cz-outline.geojson", "/data/at-outline.geojson"],
  },
  EU: { districts: ["/data/europe-countries.geojson"], outlines: [] },
};

export const SCOPE_LABEL_KEY = {
  SK: "map.scope.sk",
  CE: "map.scope.ce",
  EU: "map.scope.eu",
} as const;
