import { activeJavs, JAVS, levelLabels, type DistrictWarnings } from "@/lib/district-warnings";

/** Deň okresu z nášho modelu (icon-eu/districts.json): teploty v °C, mm, cm, km/h. */
export type MorningDay = {
  tmax: number;
  tmin: number;
  precip: number;
  snow: number;
  snowShare: number;
  frz: number;
  gust: number | null;
  cape: number | null;
};

const deg = (v: number) => {
  const r = Math.round(v);
  return r < 0 ? `−${-r}` : String(Object.is(r, -0) ? 0 : r);
};

/** Upozornenia SWS platné pre okres v daný deň (YYYY-MM-DD, miestny čas). */
export function warningsFor(w: DistrictWarnings | null, okres: string, day: string): string[] {
  if (!w?.published) return [];
  const local = (iso: string) =>
    new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });
  if (w.valid_from && local(w.valid_from) > day) return [];
  if (w.valid_to && local(w.valid_to) < day) return [];
  return activeJavs(w).flatMap((jav) => {
    const layer = w.layers[jav]!;
    const level = layer.districts[okres];
    if (!level) return [];
    const label = levelLabels(jav, layer)[level - 1];
    return [`${JAVS[jav].label.toLowerCase()}${label ? ` (${label})` : ""}`];
  });
}

/** Najvýraznejšie riziko dňa podľa modelu; null = nič výrazné. */
export function modelRisk(d: MorningDay): string | null {
  if (d.frz >= 2) return "mrznúci dážď a poľadovica";
  if ((d.gust ?? 0) >= 80) return "veľmi silný vietor";
  if (d.snow >= 10) return "výdatné sneženie";
  if (d.precip >= 30) return "výdatný dážď";
  if ((d.cape ?? 0) >= 800 && d.precip >= 2) return "búrky";
  if (d.tmax >= 34) return "horúčava";
  if (d.tmin <= -15) return "silný mráz";
  if ((d.gust ?? 0) >= 65) return "silný vietor";
  return null;
}

function precipText(d: MorningDay): string {
  if (d.precip < 0.2) return "Bez zrážok";
  const mm = d.precip < 1 ? "do 1 mm" : `okolo ${Math.round(d.precip)} mm`;
  if (d.snowShare > 0.8 && d.snow >= 1) return `Sneženie, okolo ${Math.round(d.snow)} cm`;
  if (d.snowShare > 0.8) return "Slabé sneženie";
  return `${d.snowShare >= 0.2 ? "Dážď so snehom" : "Dážď"} ${mm}`;
}

/** Text ranného súhrnu: teplota, zrážky a riziko dňa. */
export function morningMessage(
  okres: string,
  d: MorningDay,
  warnings: string[],
): { title: string; body: string } {
  const gust = (d.gust ?? 0) >= 45 ? `, nárazy vetra do ${Math.round(d.gust!)} km/h` : "";
  const risk = modelRisk(d);
  const tail = warnings.length
    ? `Upozornenie SWS: ${warnings.join(", ")}.`
    : risk
      ? `Riziko dňa: ${risk}.`
      : "Bez výrazného rizika.";
  return {
    title: `${okres} dnes: ${deg(d.tmin)} až ${deg(d.tmax)} °C`,
    body: `${precipText(d)}${gust}. ${tail}`,
  };
}
