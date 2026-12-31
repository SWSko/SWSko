/**
 * Druh zrážok (dážď / dážď so snehom / sneženie) z teploty vzduchu nameranej
 * stanicami. Radar sám skupenstvo nerozlíši, preto sa k radarovému echu
 * priradí teplota staníc v okrese. Modul je bezpečný pre prehliadač aj server.
 */
export type PrecipKind = "rain" | "mixed" | "snow";

/** do tejto teploty (vrátane) sneží */
export const SNOW_MAX_C = 0.5;
/** do tejto teploty (vrátane) padá dážď so snehom, nad ňou dážď */
export const MIXED_MAX_C = 1.5;
/** okres bez vlastnej stanice preberie najbližšiu stanicu do tejto vzdialenosti */
export const NEAREST_KM = 25;
/** staršie meranie už o druhu zrážok nerozhoduje */
export const MAX_AGE_MIN = 90;

export function precipKindOf(tempC: number): PrecipKind {
  if (tempC <= SNOW_MAX_C) return "snow";
  if (tempC <= MIXED_MAX_C) return "mixed";
  return "rain";
}

export type TempPoint = { lat: number; lon: number; temp: number; alt?: number };
export type DistrictCenter = { name: string; lat: number; lon: number; elev?: number };

/** pokles teploty s výškou [°C/m] */
const LAPSE = 0.0065;
/** Teplota stanice prepočítaná na výšku okresného mesta (ak sú obe výšky známe). */
const tempAt = (p: TempPoint, c: DistrictCenter) =>
  p.alt != null && c.elev != null ? p.temp + (p.alt - c.elev) * LAPSE : p.temp;
export type DistrictKind = {
  kind: PrecipKind;
  /** teplota, z ktorej druh vyšiel [°C] */
  temp: number;
  /** v okrese prevažuje dážď, no najchladnejšia (vyššie položená) stanica už hlási sneženie */
  snowHigher: boolean;
  /** hranica sneženia z modelu ICON-EU [m n. m.], ak druh vyšiel z nej */
  snowLine?: number;
};

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = (a.lat - b.lat) * 111.2;
  const dLon = (a.lon - b.lon) * 111.2 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

/**
 * Druh zrážok pre každý okres: medián teplôt staníc v okrese, inak najbližšia
 * stanica do 25 km od stredu okresu. Okres bez blízkej stanice v mape chýba –
 * vtedy sa zrážky nerozlišujú. So známymi výškami rozhoduje teplota vo výške okresného mesta.
 */
export function kindsByDistrict(
  points: TempPoint[],
  districtOf: (lat: number, lon: number) => string | null,
  centers: DistrictCenter[],
): Map<string, DistrictKind> {
  const inside = new Map<string, TempPoint[]>();
  for (const p of points) {
    if (!Number.isFinite(p.temp)) continue;
    const name = districtOf(p.lat, p.lon);
    if (!name) continue;
    const list = inside.get(name) ?? [];
    list.push(p);
    inside.set(name, list);
  }
  const out = new Map<string, DistrictKind>();
  for (const c of centers) {
    const own = inside.get(c.name);
    if (own?.length) {
      const temp = median(own.map((p) => tempAt(p, c)));
      const kind = precipKindOf(temp);
      out.set(c.name, {
        kind,
        temp,
        snowHigher: kind !== "snow" && precipKindOf(Math.min(...own.map((p) => p.temp))) === "snow",
      });
      continue;
    }
    let best: TempPoint | null = null;
    let bestKm = NEAREST_KM;
    for (const p of points) {
      if (!Number.isFinite(p.temp)) continue;
      const km = distanceKm(c, p);
      if (km <= bestKm) {
        best = p;
        bestKm = km;
      }
    }
    if (best) {
      const temp = tempAt(best, c);
      out.set(c.name, { kind: precipKindOf(temp), temp, snowHigher: false });
    }
  }
  return out;
}

/** do tejto výšky pod hranicou sneženia padá dážď so snehom [m] */
export const MIXED_BELOW_M = 200;
/** hranica sneženia najviac takto vysoko nad mestom → „vo vyšších polohách sneženie“ [m] */
export const HIGHER_ABOVE_M = 500;

/** Druh zrážok z hranice sneženia modelu a nadmorskej výšky okresného mesta. */
export function kindFromSnowLine(
  elev: number,
  line: number,
): { kind: PrecipKind; snowHigher: boolean } {
  if (elev >= line) return { kind: "snow", snowHigher: false };
  if (elev >= line - MIXED_BELOW_M) return { kind: "mixed", snowHigher: false };
  return { kind: "rain", snowHigher: line - elev <= HIGHER_ABOVE_M };
}

/** Hodinová hranica sneženia ICON-EU v okresných mestách (`icon-eu/districts.json`, kľúč `l`). */
export type SnowLineHourly = {
  /** miestny začiatok hodiny „YYYY-MM-DDTHH:00“; hodnota platí za hodinu, ktorá ním začína */
  times: string[];
  districts: Record<string, { l?: Array<number | null> }>;
};

const hourFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Bratislava",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

const SNOWINESS: Record<PrecipKind, number> = { rain: 0, mixed: 1, snow: 2 };

/** Miestny začiatok hodiny okamihu `at` v tvare časov z districts.json. */
export function localHourKey(at: number): string {
  return `${hourFmt.format(at).replace(" ", "T")}:00`;
}

/**
 * Druh zrážok podľa hranice sneženia ICON-EU pre okamih `at`. Okres, kde model hranicu
 * nemá (všade sneh alebo všade dážď) alebo chýba výška mesta, preberie `fallback` (teploty staníc).
 * Meranie má prednosť, keď je na sneženie z modelu priteplo.
 */
export function kindsBySnowLine(
  hourly: SnowLineHourly | null | undefined,
  seats: Array<{ name: string; elev?: number }>,
  at: number,
  fallback: Map<string, DistrictKind>,
): Map<string, DistrictKind> {
  const idx = hourly ? hourly.times.indexOf(localHourKey(at)) : -1;
  if (!hourly || idx < 0) return fallback;
  const out = new Map(fallback);
  for (const seat of seats) {
    const line = hourly.districts[seat.name]?.l?.[idx];
    if (line == null || !Number.isFinite(line) || seat.elev == null) continue;
    const model = kindFromSnowLine(seat.elev, line);
    const measured = fallback.get(seat.name);
    if (measured && SNOWINESS[measured.kind] < SNOWINESS[model.kind]) {
      out.set(seat.name, { ...measured, snowHigher: true });
      continue;
    }
    out.set(seat.name, { ...model, temp: measured?.temp ?? Number.NaN, snowLine: line });
  }
  return out;
}

/** Merania použiteľné na určenie druhu zrážok (čerstvé, s polohou). */
export function freshTempPoints(
  readings: Array<{ lat?: number; lon?: number; alt?: number; temp: number; obsTime: string }>,
  now = Date.now(),
): TempPoint[] {
  const out: TempPoint[] = [];
  for (const r of readings) {
    if (r.lat == null || r.lon == null || !Number.isFinite(r.temp)) continue;
    const at = Date.parse(r.obsTime);
    if (!Number.isFinite(at) || now - at > MAX_AGE_MIN * 60_000) continue;
    out.push({ lat: r.lat, lon: r.lon, temp: r.temp, ...(r.alt == null ? {} : { alt: r.alt }) });
  }
  return out;
}

export type PrecipLabelKey =
  | "map.precip.light"
  | "map.precip.moderate"
  | "map.precip.heavy"
  | "map.precip.heavyHail"
  | "map.precip.rain.light"
  | "map.precip.rain.moderate"
  | "map.precip.rain.heavy"
  | "map.precip.rain.heavyHail"
  | "map.precip.mixed.light"
  | "map.precip.mixed.moderate"
  | "map.precip.mixed.heavy"
  | "map.precip.snow.light"
  | "map.precip.snow.moderate"
  | "map.precip.snow.heavy";

const GENERIC: PrecipLabelKey[] = [
  "map.precip.light",
  "map.precip.moderate",
  "map.precip.heavy",
  "map.precip.heavyHail",
];
const BY_KIND: Record<PrecipKind, PrecipLabelKey[]> = {
  rain: [
    "map.precip.rain.light",
    "map.precip.rain.moderate",
    "map.precip.rain.heavy",
    "map.precip.rain.heavyHail",
  ],
  mixed: ["map.precip.mixed.light", "map.precip.mixed.moderate", "map.precip.mixed.heavy"],
  snow: ["map.precip.snow.light", "map.precip.snow.moderate", "map.precip.snow.heavy"],
};

/** Slovný popis pre skupinu intenzity (index v PRECIP_GROUPS) a druh zrážok; bez druhu všeobecné „zrážky“. */
export function precipLabelKey(group: number, kind: PrecipKind | null): PrecipLabelKey {
  const list = kind ? BY_KIND[kind] : GENERIC;
  return list[Math.min(Math.max(group, 0), list.length - 1)]!;
}

/** Farby okresov so snežením a s dažďom so snehom (slabé, mierne, výdatné); dážď má farby radaru. */
export const KIND_COLORS: Record<Exclude<PrecipKind, "rain">, [string, string, string]> = {
  snow: ["#ede9fe", "#c4b5fd", "#8b5cf6"],
  mixed: ["#fbcfe8", "#f472b6", "#db2777"],
};

export function kindColor(kind: Exclude<PrecipKind, "rain">, group: number): string {
  return KIND_COLORS[kind][Math.min(Math.max(group, 0), 2)]!;
}

export const KIND_ICON: Record<PrecipKind, string> = { rain: "🌧️", mixed: "🌨️", snow: "❄️" };

/** Teplota na celé stupne so slovenským znamienkom, napr. „−2 °C“. */
export function fmtTemp(temp: number): string {
  const r = Math.round(temp);
  return `${r < 0 ? "−" : ""}${Math.abs(r)} °C`;
}

/* ───────────── texty upozornení ───────────── */

type Level = 0 | 1 | 2;
const NOUN: Record<PrecipKind | "any", [string, string, string]> = {
  any: ["slabé zrážky", "stredné zrážky", "silné zrážky"],
  rain: ["slabý dážď", "stredne silný dážď", "silný dážď"],
  mixed: ["slabý dážď so snehom", "stredne silný dážď so snehom", "silný dážď so snehom"],
  snow: ["slabé sneženie", "mierne sneženie", "husté sneženie"],
};

function level(dbz: number): Level {
  return dbz >= 40 ? 2 : dbz >= 30 ? 1 : 0;
}

const tempNote = (d: DistrictKind | null) =>
  d && d.kind !== "rain" ? ` Teplota ${fmtTemp(d.temp)}.` : "";
const higherNote = (d: DistrictKind | null) =>
  d?.snowHigher ? " Vo vyšších polohách sneženie." : "";

/** Upozornenie na zrážky prichádzajúce podľa radaru. */
export function radarAlertText(
  okres: string,
  minutes: number,
  maxDbz: number,
  d: DistrictKind | null,
): { title: string; body: string } {
  const kind = d?.kind ?? "any";
  const what = NOUN[kind][level(maxDbz)];
  const plural = kind === "any";
  const title =
    kind === "snow"
      ? `❄️ Blíži sa sneženie — ${okres}`
      : kind === "mixed"
        ? `🌨️ Blíži sa dážď so snehom — ${okres}`
        : kind === "rain"
          ? `🌧️ Blíži sa dážď — ${okres}`
          : `Blížia sa zrážky — ${okres}`;
  const body =
    minutes < 5
      ? `Podľa radaru SHMÚ v okrese ${okres} práve ${plural ? "začínajú" : "začína"} ${what}.`
      : `Podľa radaru SHMÚ ${plural ? "majú" : "má"} v okrese ${okres} o približne ${minutes} minút začať ${what}.`;
  return { title, body: body + tempNote(d) + higherNote(d) };
}

/** Upozornenie, že stanica práve zaznamenala začiatok zrážok. */
export function stationAlertText(
  okres: string,
  station: string,
  mm: number,
  d: DistrictKind | null,
): { title: string; body: string } {
  const title =
    d?.kind === "snow"
      ? `❄️ Začalo snežiť — ${okres}`
      : d?.kind === "mixed"
        ? `🌨️ Začal dážď so snehom — ${okres}`
        : d?.kind === "rain"
          ? `🌧️ Začalo pršať — ${okres}`
          : `Začali zrážky — ${okres}`;
  const amount = mm.toFixed(1).replace(".", ",");
  return {
    title,
    body:
      `Stanica SHMÚ ${station} zaznamenala ${amount} mm za posledných 10 minút.` +
      tempNote(d) +
      higherNote(d),
  };
}
