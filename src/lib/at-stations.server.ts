import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { fetchTawesReadings } from "@/lib/tawes-current.server";
import { TAWES_BY_ID, AT_TEMP_MAX_ELEV } from "@/lib/tawes-stations";
import type { StationReading } from "@/lib/station-types";

/** Údaje GeoSphere obnovujeme raz za pol hodinu. */
export const AT_REFRESH_MS = 30 * 60_000;

export type AtStationRow = StationReading & { okres: string; tempRanked: boolean };

export type AtStationsPayload = {
  updatedAt: string;
  stations: AtStationRow[];
  warmest: AtStationRow | null;
  coldest: AtStationRow | null;
  windiest: AtStationRow | null;
};

function build(readings: StationReading[]): AtStationsPayload {
  const stations: AtStationRow[] = readings
    .map((r) => ({
      ...r,
      okres: TAWES_BY_ID.get(r.id)?.okres ?? "",
      tempRanked: (r.alt ?? 0) < AT_TEMP_MAX_ELEV,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

  const ranked = stations.filter((s) => s.tempRanked);
  const warmest = ranked.reduce<AtStationRow | null>(
    (acc, s) => (!acc || s.temp > acc.temp ? s : acc),
    null,
  );
  const coldest = ranked.reduce<AtStationRow | null>(
    (acc, s) => (!acc || s.temp < acc.temp ? s : acc),
    null,
  );
  const windiest = stations.reduce<AtStationRow | null>(
    (acc, s) => ((s.gust ?? -1) > (acc?.gust ?? -1) ? s : acc),
    null,
  );

  return { updatedAt: new Date().toISOString(), stations, warmest, coldest, windiest };
}

/** Aktuálne merania rakúskych staníc s cache na 30 minút. */
export async function loadAtStations(): Promise<AtStationsPayload> {
  setResponseHeader("Cache-Control", "public, max-age=900, s-maxage=1800");
  return edgeCached("at-stations", AT_REFRESH_MS, async () => build(await fetchTawesReadings()), {
    // Výpadok zdroja (žiadne stanice) sa medzi inštanciami nezdieľa.
    shouldStore: (payload) => payload.stations.length > 0,
    onSource: (source) => setResponseHeader("X-SWS-Cache", source),
  });
}
