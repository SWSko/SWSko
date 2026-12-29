/**
 * Automatická textová predpoveď pre okres z hodinových dát viacerých modelov.
 * Text skladajú pevné pravidlá (bez AI a bez úpravy meteorológom):
 * vývoj oblačnosti, zrážkové vlny, teplota a nárazy vetra – časované
 * časťami dňa („popoludní“, „večer a v noci“), nie presnými hodinami.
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
  /** beh hlavného vlastného modelu (ISO UTC), ak bol text primárne z neho */
  aladinRun?: string | null;
  /** ktorý vlastný model (ICON-EU, inak ALADIN) bol hlavným zdrojom textu */
  mainModel?: string | null;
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
const r = (x: number) => Math.round(x);
const deg = (x: number) => `${r(x) === 0 ? 0 : r(x)} °C`.replace("-", "−");

/** Časti dňa pre oblačnosť – rovnaké hranice ako PHASES pri zrážkach a vetre. */
const PARTS = [
  { label: "v noci", from: 0, to: 5 },
  { label: "ráno", from: 5, to: 8 },
  { label: "dopoludnia", from: 8, to: 12 },
  { label: "popoludní", from: 12, to: 17 },
  { label: "večer", from: 17, to: 24 },
] as const;

function sky(cloud: number): string {
  if (cloud < 20) return "jasno";
  if (cloud < 45) return "polojasno";
  if (cloud < 80) return "oblačno";
  return "zamračené";
}
const SKY_RANK: Record<string, number> = { jasno: 0, polojasno: 1, oblačno: 2, zamračené: 3 };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Obloha po častiach dňa (bez bodky), rovnaké susedné časti zlúči a výraznú zmenu
 * pomenuje ako vývoj: „V noci a ráno zamračené, cez deň oblačno, večer vyjasňovanie“.
 */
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
  // „dopoludnia a popoludní“ s rovnakou oblohou = „cez deň“
  for (const p of parts) {
    const i = p.labels.indexOf("dopoludnia");
    if (i >= 0 && p.labels[i + 1] === "popoludní") p.labels.splice(i, 2, "cez deň");
  }
  if (parts.length === 1) return cap(parts[0]!.sky);
  const names = (l: string[]) =>
    l.length === 1 ? l[0]! : `${l.slice(0, -1).join(", ")} a ${l[l.length - 1]}`;
  return cap(
    parts
      .map((p, i) => {
        const prev = parts[i - 1];
        const diff = prev ? (SKY_RANK[p.sky] ?? 0) - (SKY_RANK[prev.sky] ?? 0) : 0;
        const what =
          diff <= -2
            ? p.sky === "jasno"
              ? "vyjasňovanie"
              : "ubúdanie oblačnosti"
            : diff >= 2
              ? `postupne ${p.sky}`
              : p.sky;
        return `${names(p.labels)} ${what}`;
      })
      .join(", "),
  );
}

/**
 * Fázy dňa pre časovanie zrážok a vetra. Presné hodiny zámerne nepíšeme:
 * modely ich na hodinu netrafia a text by sa menil s každým behom.
 */
const PHASES = [
  { to: 5, at: "v noci", from: "od noci" },
  { to: 8, at: "ráno", from: "od rána" },
  { to: 12, at: "dopoludnia", from: "od dopoludnia" },
  { to: 17, at: "popoludní", from: "od popoludnia" },
  { to: 21, at: "večer", from: "od večera" },
  { to: 24, at: "neskoro večer", from: "neskoro večer" },
] as const;

function phaseIdx(H: number): number {
  const i = PHASES.findIndex((p) => H < p.to);
  return i < 0 ? PHASES.length - 1 : i;
}
const phaseAt = (H: number) => PHASES[phaseIdx(H)]!.at;

function until(end: number): string {
  if (end <= 8) return "do rána";
  if (end <= 13) return "do poludnia";
  if (end <= 18) return "do podvečera";
  return "do večera";
}

/**
 * Slovné časovanie úseku `start`–`end` (hodiny vrátane) v dni, ktorého hodiny
 * siahajú od `first` po `last` (bez).
 */
export function phaseSpan(start: number, end: number, first: number, last: number): string {
  const a = phaseIdx(start);
  // do ďalšej fázy úsek „patrí“, až keď do nej zasiahne aspoň dve hodiny
  const b = Math.max(a, phaseIdx(Math.max(start, end - 1)));
  const fromStart = start - first <= 2;
  const toEnd = end + 1 >= last;
  if (fromStart && toEnd && b - a >= 2) return first <= 6 ? "počas celého dňa" : "do konca dňa";
  if (a === b) return PHASES[a]!.at;
  if (b === a + 1) return a === 4 ? "večer a v noci" : `${PHASES[a]!.at} a ${PHASES[b]!.at}`;
  if (toEnd) return PHASES[a]!.from;
  if (fromStart) return until(end + 1);
  return `${PHASES[a]!.from} ${until(end + 1)}`;
}

type Episode = { start: number; end: number; hours: ConsensusHour[] };

/**
 * Zrážkové vlny (väčšina modelov). Prestávky do 3 hodín sa spoja do jednej vlny,
 * aby text nedrobil jednu situáciu na viac viet.
 */
function episodes(day: ConsensusHour[]): Episode[] {
  const out: Episode[] = [];
  for (const h of day) {
    if (!(h.wet >= 0.5 && h.precip >= 0.1)) continue;
    const H = hourOf(h.time);
    const last = out[out.length - 1];
    if (last && H - last.end <= 4) {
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
          ? "prehánky alebo búrky"
          : showers
            ? "prehánky"
            : "dážď";
  const plural = noun.includes("prehánky");
  /** tvar prídavného mena podľa rodu a čísla podstatného mena */
  const form = (m: string, n: string, p: string) => (plural ? p : noun === "sneženie" ? n : m);
  const strength = plural
    ? peak >= 8
      ? "silné "
      : ""
    : peak >= 4
      ? form("výdatný ", "výdatné ", "")
      : peak < 0.4
        ? form("slabý ", "slabé ", "")
        : "";

  const others = e.hours.map((h) => h.others).filter(ok);
  let doubt = "";
  if (others.length * 2 >= e.hours.length) {
    const o = others.reduce((a, b) => a + b, 0) / others.length;
    doubt =
      o < 0.3
        ? "ostatné modely zrážky nečakajú"
        : o < 0.6
          ? "ostatné modely sa v tom rozchádzajú"
          : "";
  } else {
    const sure = e.hours.reduce((a, h) => a + h.wet, 0) / e.hours.length;
    doubt = sure < 0.7 ? "modely sa v tom nezhodujú" : "";
  }

  const weak = sum < 1;
  const maybe = weak && doubt ? form("možný ", "možné ", "možné ") : "";
  const local = plural ? "miestami " : "";
  const amount =
    type === "sneh"
      ? `, napadnúť môže okolo ${Math.max(1, r(snow * 0.7))} cm snehu`
      : weak
        ? ""
        : `, úhrn okolo ${r(sum)} mm`;
  const extra = thunder && !noun.includes("búrky") ? ", ojedinele aj s búrkou" : "";
  const when = cap(phaseSpan(e.start, e.end, first, lastHour));
  return `${when} ${local}${maybe}${strength}${noun}${extra}${amount}${doubt ? `; ${doubt}` : ""}.`;
}

/** Text pre jeden deň z jeho zostávajúcich hodín (dnes od aktuálnej hodiny). */
export function dayText(day: ConsensusHour[]): string[] {
  if (!day.length) return [];
  const out: string[] = [];
  const first = hourOf(day[0]!.time);
  const last = hourOf(day[day.length - 1]!.time) + 1;

  const rain = episodes(day).map((e) => episodeText(e, first, last));
  if (!rain.length) {
    const otherWet = day.filter((h) => (h.others ?? 0) >= 0.5);
    const maybe = day.filter((h) => h.wet >= 0.3 && h.precip >= 0.05);
    if (otherWet.length >= 2) {
      rain.push(
        `ALADIN zrážky nečaká, väčšina ostatných modelov ich však ${phaseAt(hourOf(otherWet[0]!.time))} pripúšťa.`,
      );
    } else if (maybe.length >= 2) {
      rain.push(
        `${cap(phaseAt(hourOf(maybe[0]!.time)))} nie sú vylúčené ojedinelé zrážky, väčšina modelov ich však nečaká.`,
      );
    }
  }
  const s = skyText(day);
  if (s) out.push(rain.length ? `${s}.` : `${s}, bez zrážok.`);
  else if (!rain.length) out.push("Bez zrážok.");
  out.push(...rain);

  const dayHours = day.filter((h) => hourOf(h.time) >= 10 && hourOf(h.time) < 18);
  const morning = day.filter((h) => hourOf(h.time) >= 5 && hourOf(h.time) < 9);
  const hi = dayHours.map((h) => h.temp).filter(ok);
  const t: string[] = [];
  if (morning.length) {
    const lo = Math.min(...morning.map((h) => h.temp).filter(ok));
    if (Number.isFinite(lo)) t.push(`ráno okolo ${deg(lo)}`);
  }
  const end = day[day.length - 1]!.temp;
  if (first >= 14) {
    // denné maximum už bolo; „najviac“ by odporovalo teplote, ktorá sa práve meria
    if (ok(end)) t.push(`do polnoci okolo ${deg(end)}`);
  } else if (hi.length) {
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
    const when = cap(
      phaseSpan(hourOf(gusts[0]!.time), hourOf(gusts[gusts.length - 1]!.time), first, last),
    );
    out.push(`${when} ${g >= 70 ? "silný vietor s nárazmi" : "nárazy vetra"} okolo ${g} km/h.`);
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
