import { IMGW_BY_ID, IMGW_STATIONS } from "@/lib/pl-stations";
import type { StationReading } from "@/lib/station-types";

/**
 * Server-only čítanie hodinových synoptických meraní IMGW (Poľsko).
 * IMGW neuvádza nárazy vetra, preto ich dopĺňame z modelu Open-Meteo.
 */
const SYNOP = "https://danepubliczne.imgw.pl/api/data/synop";

type SynopRow = {
  id_stacji?: string;
  stacja?: string;
  data_pomiaru?: string;
  godzina_pomiaru?: string;
  temperatura?: string | null;
  predkosc_wiatru?: string | null;
  kierunek_wiatru?: string | null;
  wilgotnosc_wzgledna?: string | null;
  suma_opadu?: string | null;
  cisnienie?: string | null;
};

function num(raw: string | null | undefined): number | null {
  if (raw == null || raw === "") return null;
  const v = Number(raw);
  return Number.isFinite(v) ? v : null;
}

/** "2026-09-14" + "16" (miestny čas Varšavy) → ISO reťazec. */
function parseTime(day: string | undefined, hour: string | undefined): string | null {
  if (!day) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const h = Number(hour ?? "0");
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], Number.isFinite(h) ? h : 0);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Warsaw",
    timeZoneName: "shortOffset",
  });
  const part = fmt.formatToParts(new Date(asUtc)).find((p) => p.type === "timeZoneName")?.value;
  const off = /GMT([+-]\d{1,2})/.exec(part ?? "GMT+1");
  const offsetMin = (off ? Number(off[1]) : 1) * 60;
  return new Date(asUtc - offsetMin * 60_000).toISOString();
}

/** Nárazy vetra z modelu Open-Meteo (IMGW ich neposkytuje), v m/s. */
async function fetchGusts(): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  try {
    const lat = IMGW_STATIONS.map((s) => s.lat).join(",");
    const lon = IMGW_STATIONS.map((s) => s.lon).join(",");
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=wind_gusts_10m&wind_speed_unit=ms`;
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return out;
    const json = (await res.json()) as
      | { current?: { wind_gusts_10m?: number } }
      | { current?: { wind_gusts_10m?: number } }[];
    const list = Array.isArray(json) ? json : [json];
    list.forEach((entry, i) => {
      const gust = entry.current?.wind_gusts_10m;
      const station = IMGW_STATIONS[i];
      if (station && typeof gust === "number" && Number.isFinite(gust)) out.set(station.id, gust);
    });
  } catch {
    /* nárazy sú doplnkový údaj – bez nich zobrazíme aspoň priemerný vietor */
  }
  return out;
}

/** Aktuálne merania poľských staníc (IMGW). */
export async function fetchImgwReadings(): Promise<StationReading[]> {
  // IMGW občas vráti 5xx – skúsime to ešte dvakrát s krátkou pauzou
  let res: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 3000));
    try {
      res = await fetch(SYNOP, { signal: AbortSignal.timeout(25_000) });
    } catch {
      res = null;
      continue;
    }
    if (res.ok) break;
  }
  if (!res || !res.ok) throw new Error(`IMGW: HTTP ${res?.status ?? "timeout"}`);
  const rows = (await res.json()) as SynopRow[];
  const gusts = await fetchGusts();

  const out: StationReading[] = [];
  for (const r of rows) {
    const station = r.id_stacji ? IMGW_BY_ID.get(r.id_stacji) : undefined;
    if (!station) continue;
    const temp = num(r.temperatura);
    const obsTime = parseTime(r.data_pomiaru, r.godzina_pomiaru);
    if (temp == null || !obsTime) continue;

    out.push({
      id: station.id,
      name: station.name,
      temp,
      obsTime,
      lat: station.lat,
      lon: station.lon,
      alt: station.elev,
      source: "IMGW",
      humidity: num(r.wilgotnosc_wzgledna),
      wind: num(r.predkosc_wiatru),
      gust: gusts.get(station.id) ?? null,
      windDir: num(r.kierunek_wiatru),
      pressure: num(r.cisnienie),
      rain: num(r.suma_opadu),
    });
  }
  return out;
}
