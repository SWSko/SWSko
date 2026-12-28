import { PRECIP_STEP_MS, type RangeRainRow, type PrecipRange } from "./precip-range";
import { isPlausibleTemp } from "./shmu-stations";
export type RainMinute = {
  ind_kli?: number;
  minuta?: string;
  zra_uhrn?: number | null;
  vie_max_rych?: number | null;
  t?: number | null;
  tlak?: number | null;
  vlh_rel?: number | null;
  vie_pr_rych?: number | null;
  vie_pr_smer?: number | null;
};
const finite = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
export const RAIN_HOUR_MS = 3_600_000;
export function archiveHours(range: PrecipRange): number[] {
  const hours: number[] = [];
  for (
    let at = Math.floor(Date.parse(range.from) / RAIN_HOUR_MS) * RAIN_HOUR_MS;
    at < Date.parse(range.to);
    at += RAIN_HOUR_MS
  )
    hours.push(at);
  return hours;
}
/**
 * End-stamped UTC intervals require ten distinct finite, nonnegative minutes.
 * S `partial` vráti aj neúplné desaťminútovky s počtom nameraných minút.
 */
export function archiveRainSlots(
  minutes: RainMinute[],
  names: Record<number, { name: string }>,
  partial = false,
): RangeRainRow[] {
  const slots = new Map<
    string,
    {
      id: string;
      name: string;
      end: number;
      values: Map<number, number>;
      gust: number | null;
      last: { at: number; obs: NonNullable<RangeRainRow["obs"]> } | null;
    }
  >();
  for (const row of minutes) {
    if (typeof row.ind_kli !== "number" || !names[row.ind_kli] || !row.minuta) continue;
    const at = Date.parse(`${row.minuta.replace(/Z$/, "")}Z`);
    if (
      !Number.isFinite(at) ||
      at % 60_000 ||
      typeof row.zra_uhrn !== "number" ||
      !Number.isFinite(row.zra_uhrn) ||
      row.zra_uhrn < 0
    )
      continue;
    const end = Math.ceil(at / PRECIP_STEP_MS) * PRECIP_STEP_MS;
    const id = `shmu-${row.ind_kli}`,
      key = `${id}|${end}`;
    const slot = slots.get(key) ?? {
      id,
      name: names[row.ind_kli]?.name ?? id,
      end,
      values: new Map<number, number>(),
      gust: null,
      last: null,
    };
    slot.values.set(at, row.zra_uhrn);
    // najsilnejší náraz za 10 minút (m/s) – aktuálne merania ho majú len raz za hodinu
    const g = row.vie_max_rych;
    if (typeof g === "number" && Number.isFinite(g) && g >= 0)
      slot.gust = Math.max(slot.gust ?? 0, g);
    const temp = finite(row.t);
    if (temp != null && isPlausibleTemp(temp, slot.name) && at > (slot.last?.at ?? 0))
      slot.last = {
        at,
        obs: {
          temp,
          wind: finite(row.vie_pr_rych),
          wind_dir: finite(row.vie_pr_smer),
          humidity: finite(row.vlh_rel),
          pressure: finite(row.tlak),
        },
      };
    slots.set(key, slot);
  }
  return [...slots.values()]
    .filter((slot) => partial || slot.values.size === 10)
    .map((slot) => ({
      station_id: slot.id,
      station_name: slot.name,
      measured_at: new Date(slot.end).toISOString(),
      rain: Math.round([...slot.values.values()].reduce((a, b) => a + b, 0) * 100) / 100,
      gust: slot.gust,
      ...(slot.last ? { obs: slot.last.obs } : {}),
      ...(partial ? { minutes: slot.values.size } : {}),
    }));
}
