import { FORECAST_POINTS, OROGRAPHY_RULES, REGION_ORDER } from "@/lib/sk-forecast-regions";
import { fetchSounding } from "@/lib/sounding.functions";
import { summarizeSounding } from "@/lib/sounding-analysis";
import { fetchShmuReadings } from "@/lib/shmu-current.server";

const MODELS = [
  "icon_d2",
  "knmi_harmonie_arome_europe",
  "icon_eu",
  "ecmwf_ifs025",
];
const HOURLY = [
  "temperature_2m",
  "relative_humidity_2m",
  "precipitation",
  "cloud_cover",
  "wind_speed_10m",
  "wind_gusts_10m",
  "wind_direction_10m",
  "cape",
  "freezing_level_height",
  "visibility",
];

type Hourly = Record<string, unknown[]> & { time: string[] };

const r = (v: number | null, d = 0) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);
const nums = (arr: unknown[] | undefined, idx: number[]) =>
  idx.map((i) => arr?.[i]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
const max = (a: number[]) => (a.length ? Math.max(...a) : null);
const min = (a: number[]) => (a.length ? Math.min(...a) : null);
const sum = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) : null);
const avg = (a: number[]) => (a.length ? sum(a)! / a.length : null);

function summarizePeriod(h: Hourly, model: string, idx: number[]) {
  const g = (v: string) => (h[`${v}_${model}`] as unknown[] | undefined) ?? undefined;
  const t = nums(g("temperature_2m"), idx);
  if (!t.length) return null;
  const dirs = nums(g("wind_direction_10m"), idx);
  const vis = nums(g("visibility"), idx);
  return {
    tMin: r(min(t)),
    tMax: r(max(t)),
    precip: r(sum(nums(g("precipitation"), idx)), 1),
    precipHours: nums(g("precipitation"), idx).filter((v) => v >= 0.2).length,
    cloud: r(avg(nums(g("cloud_cover"), idx))),
    windMax: r(max(nums(g("wind_speed_10m"), idx))),
    gustMax: r(max(nums(g("wind_gusts_10m"), idx))),
    windDir: r(avg(dirs)),
    capeMax: r(max(nums(g("cape"), idx))),
    frzLvl: r(min(nums(g("freezing_level_height"), idx))),
    rhMax: r(max(nums(g("relative_humidity_2m"), idx))),
    visMin: vis.length ? r(min(vis)) : null,
  };
}

function bratislavaParts(iso: string) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) % 24 };
}

/** Stiahne jeden model pre všetky body; kľúče doplní o príponu modelu. */
/** ICON-D2 pokrýva len západnú a strednú časť SR (po ~20,3° v. d.). */
const inDomain = (model: string, lon: number) => model !== "icon_d2" || lon <= 20.3;

async function fetchModel(model: string): Promise<Array<Hourly | null> | null> {
  const pts = FORECAST_POINTS.filter((p) => inDomain(model, p.lon));
  const lat = pts.map((p) => p.lat).join(",");
  const lon = pts.map((p) => p.lon).join(",");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&hourly=${HOURLY.join(",")}&models=${model}&timezone=Europe%2FBratislava&forecast_days=3&wind_speed_unit=kmh`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
      if (res.ok) {
        const json = (await res.json()) as Array<{ hourly: Hourly }> | { hourly: Hourly };
        const list = Array.isArray(json) ? json : [json];
        const mapped = list.map(({ hourly }) => {
          if (!hourly?.time) return null;
          const out = { time: hourly.time } as Hourly;
          for (const [k, v] of Object.entries(hourly)) {
            if (k === "time") continue;
            out[k.endsWith(`_${model}`) ? k : `${k}_${model}`] = v as unknown[];
          }
          return out;
        });
        let j = 0;
        return FORECAST_POINTS.map((p) => (inDomain(model, p.lon) ? (mapped[j++] ?? null) : null));
      }
      console.error("open-meteo", model, res.status, (await res.text()).slice(0, 200));
      if (res.status !== 429 && res.status < 500) return null;
    } catch (e) {
      console.error("open-meteo", model, e);
    }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  return null;
}

async function modelData() {
  const results = await Promise.all(MODELS.map((m) => fetchModel(m)));
  const ok = results.filter((r): r is Array<Hourly | null> => !!r);
  if (!ok.length) throw new Error("Dáta modelov sa nepodarilo načítať (zdroj Open-Meteo je dočasne nedostupný). Skús to o pár minút.");
  const list = FORECAST_POINTS.map((_, i) => {
    const time = ok.map((r) => r[i]?.time).find(Boolean) ?? [];
    const merged = { time } as Hourly;
    for (const r of ok) if (r[i]) Object.assign(merged, r[i], { time });
    return { hourly: merged };
  });

  const now = bratislavaParts(new Date().toISOString());
  const today = now.day;
  const tomorrow = bratislavaParts(new Date(Date.now() + 86_400_000).toISOString()).day;

  return {
    today,
    tomorrow,
    nowHour: now.hour,
    points: FORECAST_POINTS.map((pt, i) => {
      const h = list[i]!.hourly;
      const periods: Record<string, number[]> = {
        dnes_zvysok: [], noc: [], zajtra_den: [], zajtra_vecer: [],
      };
      h.time.forEach((t, k) => {
        const [d, hh] = t.split("T");
        const hour = Number(hh!.slice(0, 2));
        if (d === today && hour >= now.hour) periods["dnes_zvysok"]!.push(k);
        else if ((d === today && hour >= 21) || (d === tomorrow && hour < 7)) periods["noc"]!.push(k);
        if (d === tomorrow && hour >= 7 && hour < 19) periods["zajtra_den"]!.push(k);
        if (d === tomorrow && hour >= 19) periods["zajtra_vecer"]!.push(k);
      });
      // noc – od 21 h dnes do 7 h zajtra
      periods["noc"] = h.time
        .map((t, k) => ({ t, k }))
        .filter(({ t }) => {
          const [d, hh] = t.split("T");
          const hour = Number(hh!.slice(0, 2));
          return (d === today && hour >= 21) || (d === tomorrow && hour < 7);
        })
        .map(({ k }) => k);
      const out: Record<string, Record<string, unknown>> = {};
      for (const [name, idx] of Object.entries(periods)) {
        if (!idx.length) continue;
        const byModel: Record<string, unknown> = {};
        for (const m of MODELS) {
          const s = summarizePeriod(h, m, idx);
          if (s) byModel[m] = s;
        }
        out[name] = byModel;
      }
      return { oblast: pt.region, bod: pt.name, hory: !!pt.mountain, obdobia: out };
    }),
  };
}

async function soundings() {
  const now = new Date();
  const results = await Promise.all(
    ["11035", "11747", "12843"].map(async (id) => {
      let slot = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours() >= 13 ? 12 : 0));
      for (let i = 0; i < 3; i++) {
        const res = await fetchSounding(id, slot.toISOString().slice(0, 10), slot.getUTCHours()).catch(() => null);
        if (res?.available) {
          const s = summarizeSounding(res);
          return { ...s, termin: `${res.day} ${res.hour}Z` };
        }
        slot = new Date(slot.getTime() - 12 * 3600_000);
      }
      return null;
    }),
  );
  return results.filter(Boolean);
}

async function currentObs() {
  try {
    const rows = await fetchShmuReadings();
    const sel = rows
      .filter((s) => /Bratislava|Hurbanovo|Nitra|Trenčín|Žilina|Martin|Liesek|Lipt|Poprad|Lomnick|Chopok|Banská Bystrica|Sliač|Lučenec|Rožňava|Košice|Prešov|Kamenica|Milhostov|Senica|Čadca|Telgárt/i.test(s.name))
      .slice(0, 30);
    return sel.map((s) => ({
      stanica: s.name,
      t: s.temp,
      rh: s.humidity ?? null,
      vietor_ms: s.wind ?? null,
      naraz_ms: s.gust ?? null,
      cas: s.obsTime,
    }));
  } catch {
    return [];
  }
}

export async function buildRegionalForecastInput() {
  const [models, snd, obs] = await Promise.all([modelData(), soundings(), currentObs()]);
  return { models, snd, obs };
}

export function buildPrompt(input: Awaited<ReturnType<typeof buildRegionalForecastInput>>) {
  const system = `Si skúsený synoptický meteorológ Slovenského hydrometeorologického prostredia a píšeš predpoveď pre web Severe Weather Slovakia. Píš spisovnou slovenčinou, vecne a odborne, ale zrozumiteľne pre verejnosť. Nevymýšľaj si čísla – vychádzaj z dát modelov, sondáží a meraní. Pri rozchode modelov uprednostni vysokorozlišovacie (ICON-D2 – len západ a stred SR, HARMONIE-AROME) pre dnešok a zajtra, globálne (ECMWF, ICON-EU) ber ako kontrolu synoptiky.

Odborné poznatky o Slovensku:
${OROGRAPHY_RULES}

Formát výstupu (prostý text, bez markdown znakov # a *):
1. Nadpis v prvom riadku: "Predpoveď počasia po oblastiach – <deň a dátum dnes> a <zajtra>".
2. Krátky odsek "Situácia:" – čo rozhoduje o počasí (synoptika odvodená z dát).
3. Sekcia "DNES (zvyšok dňa a noc)" a sekcia "ZAJTRA". V každej po oblastiach v poradí: ${REGION_ORDER.join(", ")}. Každá oblasť: "Názov: " + 1–3 vety (obloha, zrážky, teploty min/max v °C, vietor v km/h, riziká: búrky, hmla, mráz, silný vietor). Susedné oblasti s rovnakým počasím môžeš zlúčiť (napr. "Orava, Liptov:").
4. Sekcia "HORY" – hrebene Tatier a Fatry: teploty, vietor, nulová izoterma, viditeľnosť/oblačnosť.
5. Na konci jedna veta "Neistota:" ak sa modely výrazne rozchádzajú.
Teploty zaokrúhľuj na celé stupne a uvádzaj rozpätia (napr. 14 až 17 °C). Rýchlosti vetra v dátach sú v km/h. CAPE nad 500 J/kg s zrážkami = riziko búrok; nad 1500 J/kg a strih 0–6 km nad 15 m/s = riziko silných búrok. Vlhkosť ≥ 97 % a slabý vietor v noci = hmla.`;

  const user = `Dnešný dátum: ${input.models.today}, zajtra: ${input.models.tomorrow}, aktuálna hodina: ${input.models.nowHour}:00 (SELČ/SEČ).

Aktuálne merania SHMÚ (m/s):
${JSON.stringify(input.obs)}

Posledné aerologické sondáže (Viedeň 11035, Prostějov 11747, Budapešť 12843; CAPE J/kg, strih m/s, vlhkosť %, smery °):
${JSON.stringify(input.snd)}

Súhrny modelov po bodoch a obdobiach (tMin/tMax °C, precip mm, precipHours, cloud %, vietor/nárazy km/h, windDir °, capeMax J/kg, frzLvl m, rhMax %, visMin m):
${JSON.stringify(input.models.points)}`;

  return { system, user };
}
