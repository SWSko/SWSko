import { unzipSync, strFromU8 } from "fflate";
import { OMSZ_BY_ID } from "@/lib/hu-stations";
import type { StationReading } from "@/lib/station-types";

/**
 * Server-only čítanie 10-minútových meraní HungaroMet (open data).
 * Celé Maďarsko je v jedinom ZIP/CSV súbore, takže stačí jeden dopyt.
 */
const LATEST =
  "https://odp.met.hu/weather/weather_reports/synoptic/hungary/10_minutes/csv/HABP_10M_SYNOP_LATEST.csv.zip";

/** Merania staršie ako 3 hodiny už nepovažujeme za aktuálne. */
const MAX_AGE_MS = 3 * 60 * 60_000;

/** Chýbajúcu hodnotu HungaroMet označuje ako -999. */
function num(raw: string | undefined): number | null {
  if (!raw) return null;
  const v = Number(raw.trim());
  return Number.isFinite(v) && v > -900 ? v : null;
}

/** "202609141540" (miestny čas Budapešti) → ISO reťazec. */
function parseTime(raw: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  // Maďarsko je v rovnakom pásme ako Slovensko, použijeme posun podľa aktuálneho dátumu
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const offsetMin = tzOffsetMinutes(new Date(asUtc));
  return new Date(asUtc - offsetMin * 60_000).toISOString();
}

/** Posun Budapešti oproti UTC v minútach (60 alebo 120). */
function tzOffsetMinutes(at: Date): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Budapest",
    timeZoneName: "shortOffset",
  });
  const part = fmt.formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT+1";
  const m = /GMT([+-]\d{1,2})(?::(\d{2}))?/.exec(part);
  if (!m) return 60;
  return Number(m[1]) * 60 + (m[1].startsWith("-") ? -Number(m[2] ?? 0) : Number(m[2] ?? 0));
}

/** Aktuálne merania maďarských staníc (HungaroMet). */
export async function fetchOmszReadings(): Promise<StationReading[]> {
  const res = await fetch(LATEST, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`HungaroMet: HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  const files = unzipSync(buf);
  const first = Object.values(files)[0];
  if (!first) throw new Error("HungaroMet: prázdny archív");
  const text = strFromU8(first);

  const lines = text.split(/\r?\n/);
  const header = (lines[0] ?? "").split(";").map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);
  const iTime = col("Time");
  const iId = col("StationNumber");
  const iTemp = col("t");
  const iRain = col("r");
  const iHum = col("u");
  const iPress = col("p");
  const iWind = col("fs");
  const iWindDir = col("fsd");
  const iGust = col("fx");
  if (iTime < 0 || iId < 0 || iTemp < 0) throw new Error("HungaroMet: neznáma hlavička");

  const now = Date.now();
  const out: StationReading[] = [];

  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const p = line.split(";");
    const id = (p[iId] ?? "").trim();
    const station = OMSZ_BY_ID.get(id);
    if (!station) continue;
    const temp = num(p[iTemp]);
    const obsTime = parseTime(p[iTime] ?? "");
    if (temp == null || !obsTime) continue;
    if (now - new Date(obsTime).getTime() > MAX_AGE_MS) continue;

    out.push({
      id,
      name: station.name,
      temp,
      obsTime,
      lat: station.lat,
      lon: station.lon,
      alt: station.elev,
      source: "HungaroMet",
      humidity: iHum >= 0 ? num(p[iHum]) : null,
      wind: iWind >= 0 ? num(p[iWind]) : null,
      gust: iGust >= 0 ? num(p[iGust]) : null,
      windDir: iWindDir >= 0 ? num(p[iWindDir]) : null,
      pressure: iPress >= 0 ? num(p[iPress]) : null,
      rain: iRain >= 0 ? num(p[iRain]) : null,
    });
  }

  return out;
}
