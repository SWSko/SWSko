import {
  AngleBetween,
  Body,
  Equator,
  GeoVector,
  Horizon,
  Illumination,
  MoonPhase,
  NextMoonQuarter,
  Observer,
  SearchAltitude,
  SearchLocalSolarEclipse,
  SearchLunarEclipse,
  SearchMoonQuarter,
  SearchRiseSet,
} from "astronomy-engine";
import { METEOR_SHOWERS, type MeteorShower } from "./meteor-showers";
import { DISTRICT_CENTERS } from "./district-centers";

export type SkyPlace = { id: string; name: string; lat: number; lon: number };

/** Krajské mestá + geografický stred Slovenska. */
export const SKY_PLACES: SkyPlace[] = [
  { id: "stred", name: "Stred Slovenska", lat: 48.7, lon: 19.5 },
  { id: "ba", name: "Bratislava", lat: 48.1486, lon: 17.1077 },
  { id: "tt", name: "Trnava", lat: 48.3774, lon: 17.5872 },
  { id: "tn", name: "Trenčín", lat: 48.8945, lon: 18.0444 },
  { id: "nr", name: "Nitra", lat: 48.3069, lon: 18.0864 },
  { id: "za", name: "Žilina", lat: 49.2231, lon: 18.7394 },
  { id: "bb", name: "Banská Bystrica", lat: 48.7364, lon: 19.1462 },
  { id: "ke", name: "Košice", lat: 48.7164, lon: 21.2611 },
  { id: "po", name: "Prešov", lat: 48.9975, lon: 21.2393 },
];

const norm = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** Všetky okresy SR (ťažiská okresov), zoradené podľa abecedy. */
export const OKRES_SKY_PLACES: SkyPlace[] = DISTRICT_CENTERS.map((d) => ({
  id: `okres:${d.name}`,
  name: `okres ${d.name}`,
  lat: d.lat,
  lon: d.lon,
})).sort((a, b) => a.name.localeCompare(b.name, "sk"));

/** Miesto podľa id (mesto zo zoznamu alebo okres). */
export function findSkyPlace(id: string): SkyPlace | undefined {
  return SKY_PLACES.find((p) => p.id === id) ?? OKRES_SKY_PLACES.find((p) => p.id === id);
}

/** Miesto pre okres z profilu; neznámy okres → stred Slovenska. */
export function findPlaceByOkres(okres: string | null | undefined): SkyPlace {
  if (!okres) return SKY_PLACES[0]!;
  const key = norm(okres);
  return OKRES_SKY_PLACES.find((p) => norm(p.id.slice(6)) === key) ?? SKY_PLACES[0]!;
}

/** Najbližší okres k súradniciam (pre názov pri polohe zo zariadenia). */
export function nearestOkresName(lat: number, lon: number): string | null {
  let best: { name: string; d: number } | null = null;
  for (const c of DISTRICT_CENTERS) {
    const d = Math.hypot(c.lat - lat, (c.lon - lon) * Math.cos((lat * Math.PI) / 180));
    if (!best || d < best.d) best = { name: c.name, d };
  }
  // mimo Slovenska (ďalej než ~60 km od ťažiska okresu) názov okresu neuvádzame
  return best && best.d < 0.55 ? best.name : null;
}

function observerOf(place: SkyPlace) {
  return new Observer(place.lat, place.lon, 200);
}

export type SunMoonInfo = {
  sunrise: Date | null;
  sunset: Date | null;
  dawnCivil: Date | null;
  duskCivil: Date | null;
  dawnAstro: Date | null;
  duskAstro: Date | null;
  dayLengthMinutes: number | null;
  moonrise: Date | null;
  moonset: Date | null;
  moonPhaseAngle: number;
  moonIllumination: number;
  moonPhaseName: string;
};

function phaseName(angle: number): string {
  if (angle < 11.25 || angle >= 348.75) return "Nov";
  if (angle < 78.75) return "Dorastajúci kosáčik";
  if (angle < 101.25) return "Prvá štvrť";
  if (angle < 168.75) return "Dorastajúci mesiac";
  if (angle < 191.25) return "Spln";
  if (angle < 258.75) return "Cúvajúci mesiac";
  if (angle < 281.25) return "Posledná štvrť";
  return "Cúvajúci kosáčik";
}

function toDate(t: { date: Date } | null): Date | null {
  return t ? t.date : null;
}

export function getSunMoon(place: SkyPlace, now: Date): SunMoonInfo {
  const obs = observerOf(place);
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);

  const sunrise = toDate(SearchRiseSet(Body.Sun, obs, +1, dayStart, 2));
  const sunset = toDate(SearchRiseSet(Body.Sun, obs, -1, dayStart, 2));
  const dawnCivil = toDate(SearchAltitude(Body.Sun, obs, +1, dayStart, 2, -6));
  const duskCivil = toDate(SearchAltitude(Body.Sun, obs, -1, dayStart, 2, -6));
  const dawnAstro = toDate(SearchAltitude(Body.Sun, obs, +1, dayStart, 2, -18));
  const duskAstro = toDate(SearchAltitude(Body.Sun, obs, -1, dayStart, 2, -18));
  const moonrise = toDate(SearchRiseSet(Body.Moon, obs, +1, now, 2));
  const moonset = toDate(SearchRiseSet(Body.Moon, obs, -1, now, 2));

  const angle = MoonPhase(now);
  const illum = Illumination(Body.Moon, now);

  return {
    sunrise,
    sunset,
    dawnCivil,
    duskCivil,
    dawnAstro,
    duskAstro,
    dayLengthMinutes:
      sunrise && sunset ? Math.round((sunset.getTime() - sunrise.getTime()) / 60000) : null,
    moonrise,
    moonset,
    moonPhaseAngle: angle,
    moonIllumination: illum.phase_fraction,
    moonPhaseName: phaseName(angle),
  };
}

const QUARTER_NAMES = ["Nov", "Prvá štvrť", "Spln", "Posledná štvrť"];

export type MoonQuarterItem = { name: string; time: Date };

export function getMoonQuarters(now: Date, count = 4): MoonQuarterItem[] {
  const out: MoonQuarterItem[] = [];
  let q = SearchMoonQuarter(now);
  for (let i = 0; i < count; i++) {
    out.push({ name: QUARTER_NAMES[q.quarter] ?? "Fáza", time: q.time.date });
    q = NextMoonQuarter(q);
  }
  return out;
}

export type ShowerItem = {
  shower: MeteorShower;
  peak: Date;
  active: boolean;
  moonIllumination: number;
  condition: "výborné" | "dobré" | "slabé";
};

function yearlyDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 22, 0, 0));
}

export function getUpcomingShowers(now: Date, count = 6): ShowerItem[] {
  const items: ShowerItem[] = [];
  const year = now.getUTCFullYear();
  for (const shower of METEOR_SHOWERS) {
    for (const y of [year, year + 1]) {
      const peak = yearlyDate(y, shower.peakMonth, shower.peakDay);
      // roj berieme do úvahy ešte deň po maxime
      if (peak.getTime() < now.getTime() - 36 * 3600_000) continue;
      const illum = Illumination(Body.Moon, peak).phase_fraction;
      const start = yearlyDate(
        shower.startMonth > shower.endMonth ? y - (shower.peakMonth < 6 ? 1 : 0) : y,
        shower.startMonth,
        shower.startDay,
      );
      const end = yearlyDate(
        shower.startMonth > shower.endMonth ? y + (shower.peakMonth >= 6 ? 1 : 0) : y,
        shower.endMonth,
        shower.endDay,
      );
      items.push({
        shower,
        peak,
        active: now >= start && now <= end,
        moonIllumination: illum,
        condition: illum < 0.3 ? "výborné" : illum < 0.65 ? "dobré" : "slabé",
      });
      break;
    }
  }
  return items.sort((a, b) => a.peak.getTime() - b.peak.getTime()).slice(0, count);
}

export type EclipseItem = {
  kind: string;
  type: "solar" | "lunar";
  time: Date;
  visible: boolean;
  detail: string;
};

const SOLAR_KIND: Record<string, string> = {
  partial: "Čiastočné zatmenie Slnka",
  annular: "Prstencové zatmenie Slnka",
  total: "Úplné zatmenie Slnka",
};

const LUNAR_KIND: Record<string, string> = {
  penumbral: "Polotieňové zatmenie Mesiaca",
  partial: "Čiastočné zatmenie Mesiaca",
  total: "Úplné zatmenie Mesiaca",
};

export function getEclipses(place: SkyPlace, now: Date, count = 3): EclipseItem[] {
  const obs = observerOf(place);
  const out: EclipseItem[] = [];

  try {
    let t = now;
    for (let i = 0; i < count; i++) {
      const e = SearchLocalSolarEclipse(t, obs);
      const alt = e.peak.altitude;
      out.push({
        kind: SOLAR_KIND[String(e.kind)] ?? "Zatmenie Slnka",
        type: "solar",
        time: e.peak.time.date,
        visible: alt > 0,
        detail:
          alt > 0
            ? `Zo Slovenska viditeľné, zakrytie ${(e.obscuration * 100).toFixed(0)} %`
            : "Zo Slovenska neviditeľné (Slnko pod obzorom)",
      });
      t = new Date(e.peak.time.date.getTime() + 24 * 3600_000);
    }
  } catch {
    /* výpočet zatmenia Slnka sa nepodaril — preskočíme */
  }

  try {
    let t = now;
    for (let i = 0; i < count; i++) {
      const e = SearchLunarEclipse(t);
      const eq = Equator(Body.Moon, e.peak.date, obs, true, true);
      const hor = Horizon(e.peak.date, obs, eq.ra, eq.dec, "normal");
      out.push({
        kind: LUNAR_KIND[String(e.kind)] ?? "Zatmenie Mesiaca",
        type: "lunar",
        time: e.peak.date,
        visible: hor.altitude > 0,
        detail:
          hor.altitude > 0
            ? `Zo Slovenska viditeľné, Mesiac ${hor.altitude.toFixed(0)}° nad obzorom`
            : "Zo Slovenska neviditeľné (Mesiac pod obzorom)",
      });
      t = new Date(e.peak.date.getTime() + 24 * 3600_000);
    }
  } catch {
    /* výpočet zatmenia Mesiaca sa nepodaril — preskočíme */
  }

  return out.sort((a, b) => a.time.getTime() - b.time.getTime()).slice(0, count * 2);
}

export type PlanetItem = {
  name: string;
  magnitude: number;
  eveningAltitude: number;
  morningAltitude: number;
  best: "večer" | "ráno" | "celú noc" | "nepozorovateľná";
};

export type LocalEclipseRow = {
  place: SkyPlace;
  begin: Date | null;
  peak: Date;
  end: Date | null;
  obscuration: number;
  peakAltitude: number;
  sunset: Date | null;
  /** zatmenie končí skôr, než Slnko zapadne */
  endsBeforeSunset: boolean;
};

export type LocalEclipseInfo = {
  kind: string;
  date: Date;
  rows: LocalEclipseRow[];
};

/**
 * Najbližšie čiastočné/úplné zatmenie Slnka viditeľné zo Slovenska,
 * s miestnymi okolnosťami pre jednotlivé mestá.
 */
export function getNextLocalSolarEclipse(now: Date, withinDays = 14): LocalEclipseInfo | null {
  try {
    const ref = SKY_PLACES[0]!;
    const e = SearchLocalSolarEclipse(now, observerOf(ref));
    const when = e.peak.time.date;
    if (when.getTime() - now.getTime() > withinDays * 24 * 3600_000) return null;

    const rows: LocalEclipseRow[] = SKY_PLACES.filter((p) => p.id !== "stred").map((place) => {
      const obs = observerOf(place);
      const local = SearchLocalSolarEclipse(new Date(when.getTime() - 12 * 3600_000), obs);
      const dayStart = new Date(local.peak.time.date);
      dayStart.setHours(0, 0, 0, 0);
      const sunset = toDate(SearchRiseSet(Body.Sun, obs, -1, dayStart, 2));
      const end = local.partial_end?.time.date ?? null;
      return {
        place,
        begin: local.partial_begin?.time.date ?? null,
        peak: local.peak.time.date,
        end,
        obscuration: local.obscuration,
        peakAltitude: local.peak.altitude,
        sunset,
        endsBeforeSunset: !!(end && sunset && end.getTime() <= sunset.getTime()),
      };
    });

    return { kind: SOLAR_KIND[String(e.kind)] ?? "Zatmenie Slnka", date: when, rows };
  } catch {
    return null;
  }
}

const PLANETS: Array<{ body: Body; name: string }> = [
  { body: Body.Mercury, name: "Merkúr" },
  { body: Body.Venus, name: "Venuša" },
  { body: Body.Mars, name: "Mars" },
  { body: Body.Jupiter, name: "Jupiter" },
  { body: Body.Saturn, name: "Saturn" },
];

function altitudeOf(body: Body, when: Date, obs: Observer): number {
  const eq = Equator(body, when, obs, true, true);
  return Horizon(when, obs, eq.ra, eq.dec, "normal").altitude;
}

export function getPlanets(place: SkyPlace, now: Date): PlanetItem[] {
  const obs = observerOf(place);
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const sunset = toDate(SearchRiseSet(Body.Sun, obs, -1, dayStart, 2));
  const sunrise = toDate(SearchRiseSet(Body.Sun, obs, +1, dayStart, 2));
  const evening = new Date((sunset ?? now).getTime() + 75 * 60_000);
  const morning = new Date((sunrise ?? now).getTime() - 75 * 60_000);

  return PLANETS.map(({ body, name }) => {
    const ev = altitudeOf(body, evening, obs);
    const mo = altitudeOf(body, morning, obs);
    const best: PlanetItem["best"] =
      ev > 10 && mo > 10 ? "celú noc" : ev > 5 ? "večer" : mo > 5 ? "ráno" : "nepozorovateľná";
    return {
      name,
      magnitude: Illumination(body, now).mag,
      eveningAltitude: ev,
      morningAltitude: mo,
      best,
    };
  });
}

export type ConjunctionItem = {
  a: string;
  b: string;
  time: Date;
  separation: number;
};

const CONJ_BODIES: Array<{ body: Body; name: string }> = [
  { body: Body.Moon, name: "Mesiac" },
  ...PLANETS,
];

/** Blízke zoskupenia Mesiaca a planét v najbližších týždňoch (denné vzorkovanie). */
export function getConjunctions(now: Date, days = 45): ConjunctionItem[] {
  const out: ConjunctionItem[] = [];
  const step = 6 * 3600_000;
  const steps = Math.floor((days * 24 * 3600_000) / step);

  for (let i = 0; i < CONJ_BODIES.length; i++) {
    for (let j = i + 1; j < CONJ_BODIES.length; j++) {
      const first = CONJ_BODIES[i]!;
      const second = CONJ_BODIES[j]!;
      const limit = first.body === Body.Moon ? 5 : 4;
      let bestSep = Number.POSITIVE_INFINITY;
      let bestTime: Date | null = null;
      let prevSep = Number.POSITIVE_INFINITY;
      for (let s = 0; s <= steps; s++) {
        const when = new Date(now.getTime() + s * step);
        const sep = AngleBetween(
          GeoVector(first.body, when, true),
          GeoVector(second.body, when, true),
        );
        if (sep < bestSep) {
          bestSep = sep;
          bestTime = when;
        }
        // pri Mesiaci hľadáme prvé lokálne minimum, nie globálne
        if (first.body === Body.Moon && sep > prevSep && bestSep < limit) break;
        prevSep = sep;
      }
      if (bestTime && bestSep < limit) {
        out.push({ a: first.name, b: second.name, time: bestTime, separation: bestSep });
      }
    }
  }

  return out.sort((a, b) => a.time.getTime() - b.time.getTime()).slice(0, 8);
}

export function formatTime(d: Date | null): string {
  if (!d) return "—";
  return d.toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Bratislava",
  });
}

export function formatDateTime(d: Date): string {
  return `${formatDate(d)} · ${formatTime(d)}`;
}

export function formatDayLength(minutes: number | null): string {
  if (minutes == null) return "—";
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}
