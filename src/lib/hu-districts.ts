import type { DistrictCenter } from "@/lib/district-centers";

/**
 * 20 maďarských žúp (NUTS 3) so súradnicami stredov.
 */
export const HU_DISTRICT_CENTERS: DistrictCenter[] = [
  { name: "Baranya", lat: 46.0424, lon: 18.2159 },
  { name: "Borsod-Abaúj-Zemplén", lat: 48.1516, lon: 21.0134 },
  { name: "Budapest", lat: 47.4915, lon: 19.1073 },
  { name: "Bács-Kiskun", lat: 46.5061, lon: 19.3782 },
  { name: "Békés", lat: 46.7498, lon: 21.0663 },
  { name: "Csongrád-Csanád", lat: 46.4166, lon: 20.2488 },
  { name: "Fejér", lat: 47.1284, lon: 18.4913 },
  { name: "Győr-Moson-Sopron", lat: 47.605, lon: 17.204 },
  { name: "Hajdú-Bihar", lat: 47.4852, lon: 21.4651 },
  { name: "Heves", lat: 47.7841, lon: 20.1782 },
  { name: "Jász-Nagykun-Szolnok", lat: 47.2806, lon: 20.3578 },
  { name: "Komárom-Esztergom", lat: 47.585, lon: 18.3753 },
  { name: "Nógrád", lat: 47.9997, lon: 19.6006 },
  { name: "Pest", lat: 47.4829, lon: 19.2844 },
  { name: "Somogy", lat: 46.3147, lon: 17.5954 },
  { name: "Szabolcs-Szatmár-Bereg", lat: 48.0041, lon: 22.0054 },
  { name: "Tolna", lat: 46.4964, lon: 18.5044 },
  { name: "Vas", lat: 47.1217, lon: 16.657 },
  { name: "Veszprém", lat: 47.205, lon: 17.6562 },
  { name: "Zala", lat: 46.6496, lon: 16.8847 },
];

const BY_NAME = new Map(
  HU_DISTRICT_CENTERS.map((d) => [d.name.toLowerCase().replace(/\s*-\s*/g, "-"), d]),
);

export function huDistrictCenter(name: string): DistrictCenter | undefined {
  return BY_NAME.get(
    name
      .trim()
      .toLowerCase()
      .replace(/\s*-\s*/g, "-"),
  );
}

/** Hranice krajiny s malým presahom – filtrovanie bleskov a radarových dát. */
export const HU_BOUNDS = { minLat: 45.6, maxLat: 48.7, minLon: 16.0, maxLon: 22.95 } as const;

/** Výrez radarovej mozaiky OPERA pre Maďarsko (s malým presahom za hranice). */
export const HU_RADAR_BOUNDS = { south: 45.3, west: 15.6, north: 49.0, east: 23.3 } as const;
