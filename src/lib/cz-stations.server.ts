import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { fetchChmiModelEstimate, fetchChmiReadings } from "@/lib/chmi-current.server";
import { CHMI_STATIONS, CZ_TEMP_MAX_ELEV } from "@/lib/chmi-stations";
import type { StationReading } from "@/lib/station-types";

/** Údaje ČHMÚ obnovujeme raz za pol hodinu. */
export const CZ_REFRESH_MS = 30 * 60_000;

/** Pod týmto počtom staníc s čerstvým meraním považujeme zdroj ČHMÚ za nedostupný. */
const MIN_MEASURED = 15;

export type CzStationRow = StationReading & { okres: string; tempRanked: boolean };

export type CzStationsPayload = {
  updatedAt: string;
  /** true = ČHMÚ nedodáva merania a hodnoty sú modelový odhad, nie merania staníc */
  estimated?: boolean;
  stations: CzStationRow[];
  warmest: CzStationRow | null;
  coldest: CzStationRow | null;
  windiest: CzStationRow | null;
};

const OKRES_BY_ID = new Map(CHMI_STATIONS.map((s) => [s.id, s.okres]));

function build(readings: StationReading[], estimated = false): CzStationsPayload {
  const stations: CzStationRow[] = readings
    .map((r) => ({
      ...r,
      okres: OKRES_BY_ID.get(r.id) ?? "",
      tempRanked: (r.alt ?? 0) < CZ_TEMP_MAX_ELEV,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "cs"));

  const ranked = stations.filter((s) => s.tempRanked);
  const warmest = ranked.reduce<CzStationRow | null>(
    (acc, s) => (!acc || s.temp > acc.temp ? s : acc),
    null,
  );
  const coldest = ranked.reduce<CzStationRow | null>(
    (acc, s) => (!acc || s.temp < acc.temp ? s : acc),
    null,
  );
  const windiest = stations.reduce<CzStationRow | null>(
    (acc, s) => ((s.gust ?? -1) > (acc?.gust ?? -1) ? s : acc),
    null,
  );

  return {
    updatedAt: new Date().toISOString(),
    estimated,
    stations,
    warmest,
    coldest,
    windiest,
  };
}

/** Aktuálne merania českých staníc s cache na 30 minút. */
export async function loadCzStations(): Promise<CzStationsPayload> {
  setResponseHeader("Cache-Control", "public, max-age=900, s-maxage=1800");
  return edgeCached(
    "cz-stations",
    CZ_REFRESH_MS,
    async () => {
      const measured = await fetchChmiReadings();
      if (measured.length >= MIN_MEASURED) return build(measured);
      // Výpadok zdroja: radšej označený modelový odhad než prázdna stránka.
      const estimate = await fetchChmiModelEstimate().catch(() => []);
      return estimate.length ? build(estimate, true) : build(measured);
    },
    {
      // Výpadok zdroja (žiadne stanice) sa medzi inštanciami nezdieľa.
      shouldStore: (payload) => payload.stations.length > 0,
      onSource: (source) => setResponseHeader("X-SWS-Cache", source),
    },
  );
}
