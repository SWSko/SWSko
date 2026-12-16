import type { SoundingLevel, SoundingResult } from "@/lib/sounding.functions";
import { bulkShear, parcelStats } from "@/lib/sounding-math";
import { soundingStationName, soundingStationRegion } from "@/lib/sounding-stations";

export type SoundingSummary = {
  stationId: string;
  stationTitle: string;
  cape: number | null;
  cin: number | null;
  shear1: number | null;
  shear6: number | null;
  lowRh: number | null;
  midRh: number | null;
  surfaceDir: number | null;
  upperDir: number | null;
};

function average(values: Array<number | null>): number | null {
  const valid = values.filter((value): value is number => value != null && Number.isFinite(value));
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
}

function nearestHeightLevel(levels: SoundingLevel[], agl: number): SoundingLevel | null {
  const baseHeight = levels.find((level) => level.h != null)?.h;
  if (baseHeight == null) return null;
  return levels.reduce<SoundingLevel | null>((best, level) => {
    if (level.h == null) return best;
    if (!best?.h) return level;
    return Math.abs(level.h - baseHeight - agl) < Math.abs(best.h - baseHeight - agl)
      ? level
      : best;
  }, null);
}

export function summarizeSounding(result: SoundingResult): SoundingSummary {
  const stats = parcelStats(result.levels);
  const surface = nearestHeightLevel(result.levels, 0);
  const upper = nearestHeightLevel(result.levels, 3000);
  return {
    stationId: result.stationId,
    stationTitle: result.stationTitle || soundingStationName(result.stationId),
    cape: stats ? Math.round(stats.cape) : null,
    cin: stats ? Math.round(stats.cin) : null,
    shear1: bulkShear(result.levels, 1000),
    shear6: bulkShear(result.levels, 6000),
    lowRh: average(result.levels.filter((level) => level.p >= 850).map((level) => level.rh)),
    midRh: average(
      result.levels.filter((level) => level.p < 850 && level.p >= 500).map((level) => level.rh),
    ),
    surfaceDir: surface?.dir ?? null,
    upperDir: upper?.dir ?? null,
  };
}

function directionName(direction: number | null): string {
  if (direction == null) return "neurčené";
  const names = [
    "severné",
    "severovýchodné",
    "východné",
    "juhovýchodné",
    "južné",
    "juhozápadné",
    "západné",
    "severozápadné",
  ];
  return names[Math.round(direction / 45) % 8] ?? "neurčené";
}

function freezingHeight(levels: SoundingLevel[]): number | null {
  const surfaceHeight = levels.find((level) => level.h != null)?.h;
  if (surfaceHeight == null) return null;
  for (let index = 1; index < levels.length; index++) {
    const lower = levels[index - 1];
    const upper = levels[index];
    if (
      !lower ||
      !upper ||
      lower.t == null ||
      upper.t == null ||
      lower.h == null ||
      upper.h == null
    )
      continue;
    if (lower.t >= 0 && upper.t < 0) {
      const fraction = lower.t / (lower.t - upper.t);
      return Math.round(lower.h + fraction * (upper.h - lower.h) - surfaceHeight);
    }
  }
  return null;
}

function hasSurfaceInversion(levels: SoundingLevel[]): boolean {
  const surface = levels.find((level) => level.h != null && level.t != null);
  const surfaceHeight = surface?.h;
  const surfaceTemperature = surface?.t;
  if (surfaceHeight == null || surfaceTemperature == null) return false;
  return levels.some(
    (level) =>
      level.h != null &&
      level.t != null &&
      level.h - surfaceHeight <= 1000 &&
      level.t > surfaceTemperature + 1,
  );
}

export function buildSoundingInterpretation(
  result: SoundingResult,
  comparisons: SoundingSummary[] = [],
): { paragraphs: string[]; short: string } {
  const summary = summarizeSounding(result);
  const region = soundingStationRegion(result.stationId);
  const freezing = freezingHeight(result.levels);
  const inversion = hasSurfaceInversion(result.levels);

  let stability = "Profil je stabilný a bez podmienok pre hlbokú konvekciu";
  if ((summary.cape ?? 0) >= 1500)
    stability = `Profil je výrazne instabilný (CAPE približne ${summary.cape} J/kg) a pri spúšťacom mechanizme podporuje silné búrky`;
  else if ((summary.cape ?? 0) >= 500)
    stability = `Profil je mierne až stredne instabilný (CAPE približne ${summary.cape} J/kg) a podporuje prehánky alebo búrky`;
  else if ((summary.cape ?? 0) > 0)
    stability = `K dispozícii je len slabá instabilita (CAPE približne ${summary.cape} J/kg)`;
  if (inversion) stability += "; v spodnom kilometri je zároveň prítomná teplotná inverzia";
  stability += ".";

  const moisture =
    summary.lowRh == null
      ? "Vlhkosť spodných vrstiev sa nedá spoľahlivo určiť."
      : `Spodná troposféra je ${summary.lowRh >= 80 ? "veľmi vlhká" : summary.lowRh >= 60 ? "mierne vlhká" : "skôr suchá"} (priemerná relatívna vlhkosť približne ${Math.round(summary.lowRh)} %), stredné hladiny sú ${summary.midRh != null && summary.midRh >= 65 ? "vlhké" : "skôr suché"}.`;

  const wind = `Pri zemi prevláda ${directionName(summary.surfaceDir)} prúdenie, približne vo výške 3 km ${directionName(summary.upperDir)}. Strih vetra 0–6 km je ${summary.shear6 == null ? "neurčený" : `${summary.shear6.toFixed(1)} m/s${summary.shear6 >= 20 ? " (silný)" : summary.shear6 >= 12 ? " (mierny)" : " (slabý)"}`}.`;
  const freezingText =
    freezing == null
      ? "Hladinu mrazu profil nezachytil spoľahlivo."
      : `Hladina 0 °C leží približne ${freezing} m nad stanicou.`;

  let comparison = "Pre tento termín nebolo dostupné porovnateľné okolité meranie.";
  if (comparisons.length) {
    const names = comparisons.map((item) => soundingStationName(item.stationId)).join(", ");
    const avgCape = average(comparisons.map((item) => item.cape));
    const avgRh = average(comparisons.map((item) => item.lowRh));
    const capeRelation =
      avgCape == null || summary.cape == null
        ? "instabilitu nemožno presne porovnať"
        : summary.cape > avgCape + 150
          ? "vybraná stanica je instabilnejšia"
          : summary.cape + 150 < avgCape
            ? "okolité profily sú instabilnejšie"
            : "instabilita je podobná";
    const moistureRelation =
      avgRh == null || summary.lowRh == null
        ? "vlhkosť nemožno presne porovnať"
        : summary.lowRh > avgRh + 8
          ? "profil je vlhší než okolie"
          : summary.lowRh + 8 < avgRh
            ? "profil je suchší než okolie"
            : "vlhkosť je podobná";
    comparison = `V porovnaní so sondážami ${names}: ${capeRelation} a ${moistureRelation}.`;
  }

  const scope = `Meranie najlepšie opisuje oblasť ${region}. Je to bodová sondáž; miestne podmienky medzi stanicami sa môžu líšiť.`;
  return {
    paragraphs: [stability, moisture, `${wind} ${freezingText}`, comparison, scope],
    short: `${stability} ${wind}`,
  };
}
