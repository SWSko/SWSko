import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { fetchImgwReadings } from "@/lib/imgw-current.server";
import { IMGW_STATIONS, PL_TEMP_MAX_ELEV } from "@/lib/pl-stations";
import type { StationReading } from "@/lib/station-types";

/** IMGW zverejňuje merania raz za hodinu. */
export const PL_REFRESH_MS = 60 * 60_000;

export type PlStationRow = StationReading & { okres: string; tempRanked: boolean };

export type PlStationsPayload = {
  updatedAt: string;
  stations: PlStationRow[];
  warmest: PlStationRow | null;
  coldest: PlStationRow | null;
  windiest: PlStationRow | null;
};

const OKRES_BY_ID = new Map(IMGW_STATIONS.map((s) => [s.id, s.okres]));

function build(readings: StationReading[]): PlStationsPayload {
  const stations: PlStationRow[] = readings
    .map((r) => ({
      ...r,
      okres: OKRES_BY_ID.get(r.id) ?? "",
      tempRanked: (r.alt ?? 0) < PL_TEMP_MAX_ELEV,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));

  const ranked = stations.filter((s) => s.tempRanked);
  const warmest = ranked.reduce<PlStationRow | null>(
    (acc, s) => (!acc || s.temp > acc.temp ? s : acc),
    null,
  );
  const coldest = ranked.reduce<PlStationRow | null>(
    (acc, s) => (!acc || s.temp < acc.temp ? s : acc),
    null,
  );
  const windiest = stations.reduce<PlStationRow | null>(
    (acc, s) => ((s.gust ?? -1) > (acc?.gust ?? -1) ? s : acc),
    null,
  );

  return { updatedAt: new Date().toISOString(), stations, warmest, coldest, windiest };
}

/** Aktuálne merania poľských staníc s cache na hodinu. */
export async function loadPlStations(): Promise<PlStationsPayload> {
  setResponseHeader("Cache-Control", "public, max-age=1800, s-maxage=3600");
  return edgeCached("pl-stations", PL_REFRESH_MS, async () => build(await fetchImgwReadings()), {
    // Výpadok zdroja (žiadne stanice) sa medzi inštanciami nezdieľa.
    shouldStore: (payload) => payload.stations.length > 0,
    onSource: (source) => setResponseHeader("X-SWS-Cache", source),
  });
}
