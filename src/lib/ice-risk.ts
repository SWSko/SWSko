import {
  EMPTY_DISTRICT_WARNINGS,
  levelColors,
  levelLabels,
  type DistrictWarnings,
} from "./district-warnings";
import { distanceKm } from "./earthquakes";
import { isMountainStation } from "./shmu-stations";
import type { StationReading } from "./station-types";

/** Hlásenie, ktoré pri mraze spustí varovanie, a automatický záznam o riziku. */
export const DRIZZLE_JAV = "Mrholenie";
export const ICE_RISK_JAV = "Riziko poľadovice";

/** Riziko platí tri hodiny od posledného hlásenia mrholenia v okrese. */
export const ICE_RISK_MS = 3 * 3600_000;
/** Vzdialenejšia stanica už o teplote v mieste hlásenia nehovorí. */
const MAX_STATION_KM = 30;
const MAX_READING_AGE_MS = 40 * 60_000;

/** Najbližšia stanica s čerstvým meraním; hrebene sa neberú. */
export function nearestStation(
  lat: number,
  lon: number,
  readings: StationReading[],
  now = Date.now(),
): StationReading | null {
  let best: { s: StationReading; km: number } | null = null;
  for (const s of readings) {
    if (s.lat == null || s.lon == null || isMountainStation(s.name)) continue;
    if (now - Date.parse(s.obsTime) > MAX_READING_AGE_MS) continue;
    const km = distanceKm(lat, lon, s.lat, s.lon);
    if (km <= MAX_STATION_KM && (!best || km < best.km)) best = { s, km };
  }
  return best?.s ?? null;
}

const temp = (v: number) =>
  `${v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("sk-SK", { maximumFractionDigits: 1 })} °C`;

/** Dôvod varovania; null, ak na najbližšej stanici nemrzne. */
export function iceRiskReason(station: StationReading | null): string | null {
  if (!station || station.temp >= 0) return null;
  return `hlásené mrholenie a ${temp(station.temp)} na stanici ${station.name}`;
}

export type IceRisk = { okres: string; reason: string; until: string };

const RISK_LABEL = "Riziko (automaticky)";
const RISK_COLOR = "#FACC15";

/**
 * Pripojí automatické riziká k zverejneným upozorneniam ako vlastný stupeň poľadovice.
 * Okres, ktorému poľadovicu označil tím SWS, ostáva bez zmeny.
 */
export function withIceRisks(
  warnings: DistrictWarnings | null,
  risks: IceRisk[],
): DistrictWarnings | null {
  const manual = warnings?.layers.poladovica;
  const extra = risks.filter((r) => !manual?.districts[r.okres]);
  if (!extra.length) return warnings;
  const base = warnings ?? { ...EMPTY_DISTRICT_WARNINGS, published: true };
  const labels = manual ? levelLabels("poladovica", manual) : [];
  const colors = manual ? levelColors("poladovica", manual) : [];
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString("sk-SK", {
      timeZone: "Europe/Bratislava",
      hour: "numeric",
      minute: "2-digit",
    });
  return {
    ...base,
    layers: {
      ...base.layers,
      poladovica: {
        ...manual,
        labels: [...labels, RISK_LABEL],
        colors: [...colors, RISK_COLOR],
        districts: {
          ...manual?.districts,
          ...Object.fromEntries(extra.map((r) => [r.okres, labels.length + 1])),
        },
        notes: {
          ...manual?.notes,
          ...Object.fromEntries(
            extra.map((r) => [r.okres, `– ${r.reason}, platí do ${time(r.until)}`]),
          ),
        },
      },
    },
  };
}

export const iceRiskTitle = (okres: string) => `Riziko poľadovice v okrese ${okres}`;
