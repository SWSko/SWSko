import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { fetchOmszReadings } from "@/lib/omsz-current.server";
import { OMSZ_STATIONS, HU_TEMP_MAX_ELEV } from "@/lib/hu-stations";
import type { StationReading } from "@/lib/station-types";

/** Údaje HungaroMet obnovujeme raz za pol hodinu. */
export const HU_REFRESH_MS = 30 * 60_000;

export type HuStationRow = StationReading & { okres: string; tempRanked: boolean };

export type HuStationsPayload = {
  updatedAt: string;
  stations: HuStationRow[];
  warmest: HuStationRow | null;
  coldest: HuStationRow | null;
  windiest: HuStationRow | null;
};

const OKRES_BY_ID = new Map(OMSZ_STATIONS.map((s) => [s.id, s.okres]));

function build(readings: StationReading[]): HuStationsPayload {
  // zdroj občas vráti tú istú stanicu dvakrát — necháme len jej prvý záznam
  const seen = new Set<string>();
  const unique = readings.filter((r) => {
    const k = String(r.id);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const stations: HuStationRow[] = unique
    .map((r) => ({
      ...r,
      okres: OKRES_BY_ID.get(r.id) ?? "",
      tempRanked: (r.alt ?? 0) < HU_TEMP_MAX_ELEV,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "hu"));

  const ranked = stations.filter((s) => s.tempRanked);
  const warmest = ranked.reduce<HuStationRow | null>(
    (acc, s) => (!acc || s.temp > acc.temp ? s : acc),
    null,
  );
  const coldest = ranked.reduce<HuStationRow | null>(
    (acc, s) => (!acc || s.temp < acc.temp ? s : acc),
    null,
  );
  const windiest = stations.reduce<HuStationRow | null>(
    (acc, s) => ((s.gust ?? -1) > (acc?.gust ?? -1) ? s : acc),
    null,
  );

  return { updatedAt: new Date().toISOString(), stations, warmest, coldest, windiest };
}

/** Aktuálne merania maďarských staníc s cache na 30 minút. */
export async function loadHuStations(): Promise<HuStationsPayload> {
  setResponseHeader("Cache-Control", "public, max-age=900, s-maxage=1800");
  return edgeCached("hu-stations", HU_REFRESH_MS, async () => build(await fetchOmszReadings()), {
    // Výpadok zdroja (žiadne stanice) sa medzi inštanciami nezdieľa.
    shouldStore: (payload) => payload.stations.length > 0,
    onSource: (source) => setResponseHeader("X-SWS-Cache", source),
  });
}
