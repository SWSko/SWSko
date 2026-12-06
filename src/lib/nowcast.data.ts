import type { DistrictCenter } from "@/lib/district-centers";

export type NowcastStep = {
  /** ISO čas začiatku 15-minútového kroku */
  time: string;
  /** zrážky v mm za 15 minút */
  mm: number;
};

export type Nowcast = {
  okres: string;
  updated: string;
  /** prší práve teraz? */
  rainingNow: boolean;
  /** minúty do začiatku zrážok (null = v najbližších 2 h sa nečakajú) */
  startsInMin: number | null;
  /** minúty do konca prebiehajúcich zrážok (null = neurčené) */
  endsInMin: number | null;
  /** maximálna intenzita v mm/h v horizonte */
  peakMmH: number;
  steps: NowcastStep[];
};

const THRESHOLD = 0.1; // mm / 15 min

/** Krátkodobá predpoveď zrážok (minutely_15 z Open-Meteo, horizont 2 hodiny). */
export async function fetchNowcast(center: DistrictCenter): Promise<Nowcast> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${center.lat}&longitude=${center.lon}` +
    `&minutely_15=precipitation&forecast_minutely_15=12&timezone=GMT`;

  // Open-Meteo občas vráti dočasnú 5xx chybu – skúsime to ešte dvakrát.
  let res: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (res.ok) break;
      if (res.status < 500 && res.status !== 429) break;
    } catch {
      res = null;
    }
    if (attempt < 2) await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  if (!res?.ok) throw new Error(`Open-Meteo ${res?.status ?? "nedostupné"}`);
  const json = (await res.json()) as {
    minutely_15?: { time?: string[]; precipitation?: (number | null)[] };
  };

  const times = json.minutely_15?.time ?? [];
  const vals = json.minutely_15?.precipitation ?? [];
  const now = Date.now();

  const steps: NowcastStep[] = [];
  for (let i = 0; i < times.length; i += 1) {
    // Časy sú v UTC bez označenia pásma – bez „Z“ by ich server aj prehliadač
    // čítali ako miestny čas a odhad začiatku zrážok by bol posunutý o 1–2 h.
    const t = Date.parse(`${times[i]}Z`);
    if (!Number.isFinite(t)) continue;
    // ponecháme aktuálny a budúce kroky
    if (t + 15 * 60_000 < now) continue;
    steps.push({ time: new Date(t).toISOString(), mm: Number(vals[i] ?? 0) || 0 });
  }

  const rainingNow = (steps[0]?.mm ?? 0) >= THRESHOLD;
  let startsInMin: number | null = null;
  let endsInMin: number | null = null;

  for (let i = 0; i < steps.length; i += 1) {
    const wet = (steps[i] as NowcastStep).mm >= THRESHOLD;
    const minutes = Math.max(
      0,
      Math.round((new Date((steps[i] as NowcastStep).time).getTime() - now) / 60_000),
    );
    if (!rainingNow && wet && startsInMin === null) startsInMin = minutes;
    if (rainingNow && !wet && endsInMin === null) endsInMin = minutes;
  }

  const peakMmH = steps.reduce((m, s) => Math.max(m, s.mm * 4), 0);

  return {
    okres: center.name,
    updated: new Date().toISOString(),
    rainingNow,
    startsInMin,
    endsInMin,
    peakMmH: Math.round(peakMmH * 10) / 10,
    steps,
  };
}
