/** Modelové úhrny zrážok nad SR — sťahuje prehliadač (Open-Meteo), sčíta 24/48 h. */

export const PRECIP_MODELS = [
  { id: "ecmwf_ifs025", label: "ECMWF" },
  { id: "icon_eu", label: "ICON" },
  { id: "meteofrance_arpege_europe", label: "ALADIN (ARPEGE)" },
  { id: "gfs_seamless", label: "GFS" },
] as const;

export type ModelId = (typeof PRECIP_MODELS)[number]["id"];

export const GRID = { lat0: 47.7, lat1: 49.65, lon0: 16.8, lon1: 22.6, dLat: 0.25, dLon: 0.3 };
export const ROWS = Math.round((GRID.lat1 - GRID.lat0) / GRID.dLat) + 1;
export const COLS = Math.round((GRID.lon1 - GRID.lon0) / GRID.dLon) + 1;

/** ICON-D2 pokrýva SR len po ~18,3° v. d. */
export const inDomain = (model: string, lon: number) => model !== "icon_d2" || lon <= 18.3;

export type ModelHourly = { time: string[]; values: Array<Array<number | null> | null> };

/** Sedem pásiem podľa predlohy SWS. */
export const PRECIP_BANDS = [
  { min: 0, label: "0 - 5 mm", color: "#1f4a10" },
  { min: 5, label: "5 - 15 mm", color: "#22e61c" },
  { min: 15, label: "15 - 30 mm", color: "#2ef0e6" },
  { min: 30, label: "30 - 50 mm", color: "#1a1af0" },
  { min: 50, label: "50 - 75 mm", color: "#f01af0" },
  { min: 75, label: "75 - 100 mm", color: "#ff1a1a" },
  { min: 100, label: "> 100 mm", color: "#5c1208" },
] as const;

export function bandColor(mm: number): string {
  let c: string = PRECIP_BANDS[0].color;
  for (const b of PRECIP_BANDS) if (mm >= b.min) c = b.color;
  return c;
}

export function gridPoints() {
  const pts: { lat: number; lon: number; r: number; c: number }[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      pts.push({
        lat: +(GRID.lat0 + r * GRID.dLat).toFixed(3),
        lon: +(GRID.lon0 + c * GRID.dLon).toFixed(3),
        r,
        c,
      });
  return pts;
}

const cache = new Map<string, { at: number; data: ModelHourly }>();

export async function fetchModel(model: ModelId): Promise<ModelHourly> {
  const hit = cache.get(model);
  if (hit && Date.now() - hit.at < 60 * 60_000) return hit.data;
  const all = gridPoints();
  const pts = all.filter((p) => inDomain(model, p.lon));
  const values: ModelHourly["values"] = all.map(() => null);
  let time: string[] = [];
  const BATCH = 100;
  for (let i = 0; i < pts.length; i += BATCH) {
    const part = pts.slice(i, i + BATCH);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${part.map((p) => p.lat).join(",")}` +
      `&longitude=${part.map((p) => p.lon).join(",")}&hourly=precipitation&models=${model}` +
      `&timezone=Europe%2FBratislava&forecast_days=3`;
    let json: unknown = null;
    for (let a = 0; a < 3 && !json; a++) {
      const res = await fetch(url).catch(() => null);
      if (res?.ok) json = await res.json();
      else await new Promise((r) => setTimeout(r, 1500 * (a + 1)));
    }
    if (!json) throw new Error("Model sa nepodarilo načítať.");
    const list = (Array.isArray(json) ? json : [json]) as Array<{
      hourly?: { time: string[]; precipitation: Array<number | null> };
    }>;
    list.forEach((item, k) => {
      const p = part[k]!;
      if (!item.hourly) return;
      if (!time.length) time = item.hourly.time;
      values[p.r * COLS + p.c] = item.hourly.precipitation;
    });
  }
  const data = { time, values };
  cache.set(model, { at: Date.now(), data });
  return data;
}

/** Index prvej hodiny = najbližšia celá hodina (miestny čas). */
export function startIndex(time: string[], now = new Date()): number {
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  })
    .format(now)
    .replace(" ", "T")
    .slice(0, 13);
  const idx = time.findIndex((t) => t.slice(0, 13) > local);
  return idx < 0 ? 0 : idx;
}

/** Úhrn za `hours` hodín; null mimo domény modelu. */
export function sumGrid(
  data: ModelHourly,
  hours: number,
): { sums: Array<number | null>; from: string; to: string } {
  const s = startIndex(data.time);
  const sums = data.values.map((v) => {
    if (!v) return null;
    let t = 0;
    let n = 0;
    for (let i = s; i < s + hours && i < v.length; i++) {
      const x = v[i];
      if (typeof x === "number") {
        t += x;
        n++;
      }
    }
    return n ? t : null;
  });
  return {
    sums,
    from: data.time[s] ?? "",
    to: data.time[Math.min(s + hours, data.time.length - 1)] ?? "",
  };
}

export function meanGrids(grids: Array<Array<number | null>>): Array<number | null> {
  return grids[0]!.map((_, i) => {
    const v = grids.map((g) => g[i]).filter((x): x is number => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  });
}

export const PLATE: Record<string, string> = {
  "Bratislava I": "BA",
  Malacky: "MA",
  Pezinok: "PK",
  Senec: "SC",
  "Dunajská Streda": "DS",
  Galanta: "GA",
  Hlohovec: "HC",
  Piešťany: "PN",
  Senica: "SE",
  Skalica: "SI",
  Trnava: "TT",
  "Bánovce nad Bebravou": "BN",
  Ilava: "IL",
  Myjava: "MY",
  "Nové Mesto nad Váhom": "NM",
  Partizánske: "PE",
  "Považská Bystrica": "PB",
  Prievidza: "PD",
  Púchov: "PU",
  Trenčín: "TN",
  Komárno: "KN",
  Levice: "LV",
  Nitra: "NR",
  "Nové Zámky": "NZ",
  Šaľa: "SA",
  Topoľčany: "TO",
  "Zlaté Moravce": "ZM",
  Bytča: "BY",
  Čadca: "CA",
  "Dolný Kubín": "DK",
  "Kysucké Nové Mesto": "KM",
  "Liptovský Mikuláš": "LM",
  Martin: "MT",
  Námestovo: "NO",
  Ružomberok: "RK",
  "Turčianske Teplice": "TR",
  Tvrdošín: "TS",
  Žilina: "ZA",
  "Banská Bystrica": "BB",
  "Banská Štiavnica": "BS",
  Brezno: "BR",
  Detva: "DT",
  Krupina: "KA",
  Lučenec: "LC",
  Poltár: "PT",
  Revúca: "RA",
  "Rimavská Sobota": "RS",
  "Veľký Krtíš": "VK",
  Zvolen: "ZV",
  Žarnovica: "ZC",
  "Žiar nad Hronom": "ZH",
  Bardejov: "BJ",
  Humenné: "HE",
  Kežmarok: "KK",
  Levoča: "LE",
  Medzilaborce: "ML",
  Poprad: "PP",
  Prešov: "PO",
  Sabinov: "SB",
  Snina: "SV",
  "Stará Ľubovňa": "SL",
  Stropkov: "SP",
  Svidník: "SK",
  "Vranov nad Topľou": "VT",
  Gelnica: "GL",
  "Košice I": "KE",
  "Košice - okolie": "KS",
  Michalovce: "MI",
  Rožňava: "RV",
  Sobrance: "SO",
  "Spišská Nová Ves": "SN",
  Trebišov: "TV",
};
