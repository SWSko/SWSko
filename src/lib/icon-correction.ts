/**
 * Skúšobná korekcia denných maxím ICON-EU. Model ich na staniciach SHMÚ podhodnocuje:
 * za január 2025 – september 2026 (20 staníc, predpoveď deň vopred) klesla s ňou priemerná
 * chyba maxima z 1,4 na 1,0 °C. Noc, mapy modelu, riziko poľadovice ani vyhodnotenie
 * predpovedí nemení – tie čítajú pôvodné hodnoty.
 */
export const MAX_CORRECTION = {
  /** °C pri slnečnom počasí (oblačnosť do `clearCloud` %) */
  sunny: 2,
  /** °C pri zamračenom počasí (oblačnosť od `overcastCloud` %) */
  overcast: 1,
  clearCloud: 30,
  overcastCloud: 80,
};

type Values = Array<number | null>;
const isNum = (v: number | null | undefined): v is number => v != null && Number.isFinite(v);
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Prídavok k maximu podľa oblačnosti; medzi slnečným a zamračeným počasím sa mení plynule. */
export function maxOffset(cloud: number): number {
  const { sunny, overcast, clearCloud, overcastCloud } = MAX_CORRECTION;
  const k = Math.max(0, Math.min(1, (cloud - clearCloud) / (overcastCloud - clearCloud)));
  return sunny + (overcast - sunny) * k;
}

/** Podiel prídavku v danej hodine: ráno nabieha, 12:00–16:00 plný, do 21:00 doznie. */
export function hourWeight(hour: number): number {
  if (hour <= 7 || hour >= 21) return 0;
  if (hour < 12) return (hour - 7) / 5;
  return hour <= 16 ? 1 : (21 - hour) / 5;
}

/** Hodinové teploty s korekciou; deň bez údajov o oblačnosti ostane pôvodný. */
export function correctTemps(times: string[], temps: Values, clouds: Values): Values {
  const byDay = new Map<string, { noon: number[]; day: number[] }>();
  times.forEach((time, i) => {
    const cloud = clouds[i];
    if (!isNum(cloud)) return;
    const hour = Number(time.slice(11, 13));
    if (!hourWeight(hour)) return;
    const date = time.slice(0, 10);
    const d = byDay.get(date) ?? { noon: [], day: [] };
    byDay.set(date, d);
    d.day.push(cloud);
    if (hour >= 9 && hour <= 15) d.noon.push(cloud);
  });
  const offsets = new Map<string, number>();
  for (const [date, { noon, day }] of byDay) {
    // z neúplného dňa (popoludňajší beh modelu) stačí oblačnosť zvyšných hodín
    const list = noon.length ? noon : day;
    offsets.set(date, maxOffset(list.reduce((a, b) => a + b, 0) / list.length));
  }
  return times.map((time, i) => {
    const t = temps[i];
    if (!isNum(t)) return t ?? null;
    const offset = offsets.get(time.slice(0, 10)) ?? 0;
    return round1(t + offset * hourWeight(Number(time.slice(11, 13))));
  });
}

/** Denné maximá zvýšené o toľko, o koľko stúplo maximum z hodín toho dňa. */
export function correctDays<T extends { date: string; tmax: number }>(
  days: T[],
  times: string[],
  before: Values,
  after: Values,
): T[] {
  const top = (list: Values, date: string) =>
    Math.max(...list.filter((v, i): v is number => isNum(v) && times[i]!.startsWith(date)));
  return days.map((d) => {
    const change = top(after, d.date) - top(before, d.date);
    return Number.isFinite(change) ? { ...d, tmax: round1(d.tmax + change) } : d;
  });
}
