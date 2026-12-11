/**
 * Automatická textová predpoveď pre okres z hodinových dát viacerých modelov.
 * Text skladajú pevné pravidlá (bez AI a bez úpravy meteorológom):
 * časti dňa, začiatok a koniec zrážok, teploty a nárazy vetra.
 */

import { precipType } from "@/lib/district-forecast.data";

/** Jedna hodina z jedného modelu. */
export type ModelHour = {
  temp: number | null;
  precip: number | null;
  /** nový sneh v cm */
  snow: number | null;
  cloud: number | null;
  gust: number | null;
  code: number | null;
  cape: number | null;
  /** typ zrážok ALADIN (kategória 1–6), ak je k dispozícii */
  kind?: number | null;
};

/** Hodina zhrnutá cez všetky modely. */
export type ConsensusHour = {
  /** lokálny čas "YYYY-MM-DDTHH:00" */
  time: string;
  models: number;
  temp: number | null;
  tempLo: number | null;
  tempHi: number | null;
  precip: number;
  /** podiel modelov so zrážkami ≥ 0,1 mm */
  wet: number;
  snowWater: number;
  cloud: number | null;
  gust: number | null;
  /** podiel modelov s búrkou (kód 95–99) */
  thunder: number;
  cape: number | null;
  /** mrznúci dážď (ALADIN, kategória 5) */
  freezing?: boolean;
  /** hodina z ALADIN-u: podiel ostatných modelov so zrážkami */
  others?: number;
};

export type TextDay = { date: string; label: string; text: string[] };
export type TextForecast = {
  okres: string;
  models: string[];
  /** beh ALADIN (ISO UTC), ak bol text primárne z neho */
  aladinRun?: string | null;
  days: TextDay[];
  updatedAt: string;
};

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const ok = (x: number | null | undefined): x is number => x != null && Number.isFinite(x);

export function consensus(time: string, hours: ModelHour[]): ConsensusHour {
  const pick = (k: keyof ModelHour) => hours.map((h) => h[k]).filter(ok);
  const temps = pick("temp");
  const precs = pick("precip");
  const snows = pick("snow");
  const codes = pick("code");
  return {
    time,
    models: precs.length,
    temp: median(temps),
    tempLo: temps.length ? Math.min(...temps) : null,
    tempHi: temps.length ? Math.max(...temps) : null,
    precip: median(precs) ?? 0,
    wet: precs.length ? precs.filter((p) => p >= 0.1).length / precs.length : 0,
    // Open-Meteo: 7 cm nového snehu ≈ 10 mm vody
    snowWater: (median(snows) ?? 0) / 0.7,
    cloud: median(pick("cloud")),
    gust: median(pick("gust")),
    thunder: codes.length ? codes.filter((c) => c >= 95).length / codes.length : 0,
    cape: median(pick("cape")),
    freezing: hours.some((h) => h.kind === 5),
  };
}

const hourOf = (t: string) => Number(t.slice(11, 13));
const hh = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;
const r = (x: number) => Math.round(x);
const deg = (x: number) => `${r(x) === 0 ? 0 : r(x)} °C`.replace("-", "−");

const PARTS = [
  { id: "noc", label: "v noci", from: 0, to: 6 },
  { id: "rano", label: "ráno", from: 6, to: 10 },
  { id: "den", label: "cez deň", from: 10, to: 18 },
  { id: "vecer", label: "večer", from: 18, to: 24 },
] as const;

function sky(cloud: number): string {
  if (cloud < 20) return "jasno";
  if (cloud < 45) return "polojasno";
  if (cloud < 80) return "oblačno";
  return "zamračené";
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Obloha po častiach dňa, rovnaké susedné časti zlúči: „Ráno a cez deň jasno, večer oblačno.“ */
function skyText(day: ConsensusHour[]): string | null {
  const parts: Array<{ labels: string[]; sky: string }> = [];
  for (const p of PARTS) {
    const cl = day
      .filter((h) => hourOf(h.time) >= p.from && hourOf(h.time) < p.to)
      .map((h) => h.cloud)
      .filter(ok);
    if (cl.length < 2) continue;
    const s = sky(cl.reduce((a, b) => a + b, 0) / cl.length);
    const last = parts[parts.length - 1];
    if (last && last.sky === s) last.labels.push(p.label);
    else parts.push({ labels: [p.label], sky: s });
  }
  if (!parts.length) return null;
  if (parts.length === 1) return `${cap(parts[0]!.sky)}.`;
  const names = (l: string[]) =>
    l.length === 1 ? l[0]! : `${l.slice(0, -1).join(", ")} a ${l[l.length - 1]}`;
  return `${cap(parts.map((p) => `${names(p.labels)} ${p.sky}`).join(", "))}.`;
}

type Episode = { start: number; end: number; hours: ConsensusHour[] };

/** Súvislé úseky so zrážkami (väčšina modelov), medzery do 1 h sa spoja. */
function episodes(day: ConsensusHour[]): Episode[] {
  const out: Episode[] = [];
  for (const h of day) {
    if (!(h.wet >= 0.5 && h.precip >= 0.1)) continue;
    const H = hourOf(h.time);
    const last = out[out.length - 1];
    if (last && H - last.end <= 2) {
      last.end = H;
      last.hours.push(h);
    } else out.push({ start: H, end: H, hours: [h] });
  }
  return out;
}

function episodeText(e: Episode, first: number, lastHour: number): string {
  const sum = e.hours.reduce((a, h) => a + h.precip, 0);
  const snow = e.hours.reduce((a, h) => a + h.snowWater, 0);
  const peak = Math.max(...e.hours.map((h) => h.precip));
  const freezing = e.hours.filter((h) => h.freezing).length * 2 >= e.hours.length;
  const type = precipType(sum, snow, freezing) ?? "dážď";
  const thunder = e.hours.some((h) => h.thunder >= 0.3 || ((h.cape ?? 0) > 600 && h.precip > 1));
  const showers = peak >= 2 && sum < peak * 2.5;
  const noun =
    type === "sneh"
      ? showers
        ? "snehové prehánky"
        : "sneženie"
      : type === "dážď so snehom" || type === "mrznúci dážď"
        ? type
        : thunder
          ? "búrky"
          : showers
            ? "prehánky"
            : "dážď";
  const strength =
    noun === "búrky" || noun === "prehánky" || noun === "snehové prehánky"
      ? peak >= 8
        ? "silné "
        : ""
      : peak >= 4
        ? "výdatný "
        : peak < 0.4
          ? "slabý "
          : "";
  const adj = noun === "sneženie" ? strength.replace("ý ", "é ") : strength;

  const end = e.end + 1;
  const from = e.start <= first;
  const to = end >= lastHour;
  const when =
    from && to
      ? "Počas celého dňa"
      : from
        ? `Do ${hh(end)}`
        : to
          ? `Od ${hh(e.start)}`
          : `Od ${hh(e.start)} do ${hh(end)}`;

  const amount =
    type === "sneh" ? `${Math.max(1, r(snow * 0.7))} cm snehu` : `${sum < 1 ? "do 1" : r(sum)} mm`;
  const others = e.hours.map((h) => h.others).filter(ok);
  let note = "";
  if (others.length * 2 >= e.hours.length) {
    const o = others.reduce((a, b) => a + b, 0) / others.length;
    note =
      o < 0.3
        ? " (ostatné modely zrážky nečakajú)"
        : o < 0.6
          ? " (ostatné modely sa rozchádzajú)"
          : "";
  } else {
    const sure = e.hours.reduce((a, h) => a + h.wet, 0) / e.hours.length;
    note = sure < 0.7 ? " (modely sa v tom nezhodujú)" : "";
  }
  const extra = thunder && noun !== "búrky" ? ", môže sa blýskať" : "";
  return `${when} ${adj}${noun}${extra}, spolu asi ${amount}${note}.`;
}

/** Text pre jeden deň. `fromHour` = prvá zostávajúca hodina (dnes aktuálna). */
export function dayText(day: ConsensusHour[]): string[] {
  if (!day.length) return [];
  const out: string[] = [];
  const first = hourOf(day[0]!.time);
  const last = hourOf(day[day.length - 1]!.time) + 1;

  const s = skyText(day);
  if (s) out.push(s);

  const eps = episodes(day);
  for (const e of eps) out.push(episodeText(e, first, last));
  if (!eps.length) {
    const otherWet = day.filter((h) => (h.others ?? 0) >= 0.5);
    const maybe = day.filter((h) => h.wet >= 0.3 && h.precip >= 0.05);
    if (otherWet.length >= 2) {
      out.push(
        `ALADIN zrážky nečaká, väčšina ostatných modelov ich však dáva okolo ${hh(hourOf(otherWet[0]!.time))}.`,
      );
    } else if (maybe.length >= 2) {
      const H = hourOf(maybe[0]!.time);
      const part = PARTS.find((p) => H >= p.from && H < p.to)?.label ?? "";
      out.push(`${cap(part)} nie sú vylúčené ojedinelé zrážky, väčšina modelov ich však nečaká.`);
    } else out.push("Bez zrážok.");
  }

  const dayHours = day.filter((h) => hourOf(h.time) >= 10 && hourOf(h.time) < 18);
  const morning = day.filter((h) => hourOf(h.time) >= 5 && hourOf(h.time) < 9);
  const hi = dayHours.map((h) => h.temp).filter(ok);
  const t: string[] = [];
  if (morning.length) {
    const lo = Math.min(...morning.map((h) => h.temp).filter(ok));
    if (Number.isFinite(lo)) t.push(`ráno okolo ${deg(lo)}`);
  }
  if (hi.length) {
    const max = Math.max(...hi);
    const hiH = dayHours.find((h) => h.temp === max)!;
    const lo = hiH.tempLo ?? max;
    const up = hiH.tempHi ?? max;
    t.push(
      up - lo >= 2
        ? `cez deň ${deg(lo).replace(" °C", "")} až ${deg(up)}`
        : `cez deň najviac ${deg(max)}`,
    );
  }
  if (t.length) out.push(`Teplota ${t.join(", ")}.`);

  const gusts = day.filter((h) => (h.gust ?? 0) >= 40);
  if (gusts.length) {
    const peak = gusts.reduce((a, h) => ((h.gust ?? 0) > (a.gust ?? 0) ? h : a));
    const g = r((peak.gust ?? 0) / 5) * 5;
    out.push(
      `${g >= 70 ? "Silný vietor, nárazy" : "Nárazy vetra"} do ${g} km/h, najviac okolo ${hh(hourOf(peak.time))}.`,
    );
  }
  return out;
}

const LABELS = ["Dnes", "Zajtra", "Pozajtra"];

/** Zoskupí hodiny podľa dní od aktuálnej hodiny, najviac 3 dni. */
export function buildDays(hours: ConsensusHour[], nowLocal: string): TextDay[] {
  const start = nowLocal.slice(0, 13);
  const today = nowLocal.slice(0, 10);
  const byDate = new Map<string, ConsensusHour[]>();
  for (const h of hours) {
    if (h.time.slice(0, 13) < start || h.models === 0) continue;
    const d = h.time.slice(0, 10);
    if (!byDate.has(d)) byDate.set(d, []);
    byDate.get(d)!.push(h);
  }
  const days: TextDay[] = [];
  for (const [date, list] of byDate) {
    if (list.length < 3) continue; // dnes neskoro večer už nemá zmysel
    const idx = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
    if (idx < 0 || idx > 2) continue;
    days.push({ date, label: LABELS[idx]!, text: dayText(list) });
  }
  return days;
}
