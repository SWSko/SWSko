import { precipRangeLabel, sumPrecipRange, validatePrecipRange, type PrecipRange, type PrecipHistoryBounds } from "./precip-range";

/**
 * Oficiálne úhrny zrážok SHMÚ zo všetkých zrážkomerných staníc
 * (automatické meteostanice + zrážkomerná sieť, ~480 staníc).
 * Zdroj: verejná stránka SHMÚ „Úhrn zrážok — celé Slovensko“.
 */
export type ShmuPrecipStation = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  mm: number;
};

export type ShmuPrecipResult = {
  stations: ShmuPrecipStation[];
  /** popis obdobia priamo zo SHMÚ (napr. „za 24 hod. k dátumu a času 11.9.2026 11:00“) */
  label: string | null;
};

type HistoryRow = {
  station_id: string;
  station_name: string;
  measured_at: string;
  rain: number | string | null;
};

const URL_BASE = "https://www.shmu.sk/sk/?id=hydro_zra_all&page=1&uhrny=";

const STATION_RE =
  /\{nazov:'(.*?)',lat:([\d.]+),lon:([\d.]+),ids:'.*?',value:'(.*?)',uid:'(.*?)'\}/g;

const cache = new Map<number, { at: number; data: ShmuPrecipResult }>();
const TTL_MS = 5 * 60_000;

/** Úhrny zrážok za posledných `hours` hodín pre všetky stanice SHMÚ. */
export async function fetchShmuPrecipSums(hours: 1 | 6 | 24): Promise<ShmuPrecipResult> {
  const hit = cache.get(hours);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  const res = await fetch(`${URL_BASE}${hours}`, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; SWS/1.0)" },
  });
  if (!res.ok) throw new Error(`SHMÚ ${res.status}`);
  const html = await res.text();

  const stations: ShmuPrecipStation[] = [];
  for (const m of html.matchAll(STATION_RE)) {
    const [, rawName, lat, lon, value, uid] = m;
    const mm = Number.parseFloat((value ?? "").replace(",", "."));
    const la = Number.parseFloat(lat ?? "");
    const lo = Number.parseFloat(lon ?? "");
    if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
    // názov má tvar „11060 - Osturňa“ — číselný indikatív odrežeme
    const name = (rawName ?? "").replace(/^\d+\s*-\s*/, "").trim();
    stations.push({
      id: uid ?? name,
      name,
      lat: la,
      lon: lo,
      mm: Number.isFinite(mm) ? mm : 0,
    });
  }

  const label = html.match(/Úhrny zrážok za[^<]*/)?.[0]?.trim() ?? null;
  const data: ShmuPrecipResult = { stations, label };
  if (stations.length) cache.set(hours, { at: Date.now(), data });
  return data;
}

/**
 * Orientačný úhrn za vlastné obdobie z 10-minútovej histórie automatických
 * staníc SHMÚ. História sa uchováva 48 hodín.
 */
export async function fetchShmuHistoryPrecipSums(hours: number): Promise<ShmuPrecipResult> {
  const hit = cache.get(hours);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  const [{ createServerSupabaseClient }, { SHMU_STATION_MAP }] = await Promise.all([
    import("@/lib/supabase-helpers"),
    import("@/lib/shmu-stations"),
  ]);
  const supabase = createServerSupabaseClient();
  const { data: newest, error: newestError } = await supabase
    .from("station_history")
    .select("measured_at")
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (newestError || !newest?.measured_at) throw newestError ?? new Error("História je prázdna.");

  const end = new Date(newest.measured_at).getTime();
  const cutoff = new Date(end - hours * 3_600_000).toISOString();
  const totals = new Map<string, { name: string; mm: number }>();

  for (let from = 0; ; from += 1000) {
    const { data: page, error } = await supabase
      .from("station_history")
      .select("station_id, station_name, measured_at, rain")
      .gte("measured_at", cutoff)
      .lte("measured_at", newest.measured_at)
      .order("measured_at", { ascending: false })
      .range(from, from + 999);
    if (error) throw error;
    const rows = (page ?? []) as HistoryRow[];
    for (const row of rows) {
      const rain = row.rain == null ? 0 : Number(row.rain);
      const current = totals.get(row.station_id) ?? { name: row.station_name, mm: 0 };
      if (Number.isFinite(rain) && rain > 0) current.mm += rain;
      totals.set(row.station_id, current);
    }
    if (rows.length < 1000) break;
  }

  const stations = [...totals.entries()].flatMap(([id, total]) => {
    const stationNumber = Number.parseInt(id.replace(/^shmu-/, ""), 10);
    const station = SHMU_STATION_MAP[stationNumber];
    if (!station) return [];
    return [{
      id,
      name: total.name || station.name,
      lat: station.lat,
      lon: station.lon,
      mm: Math.round(total.mm * 100) / 100,
    }];
  });
  const measured = new Date(end).toLocaleString("sk-SK", {
    timeZone: "Europe/Bratislava",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const data = {
    stations,
    label: `Úhrny za ${hours} h k ${measured} · automatické stanice`,
  };
  if (stations.length) cache.set(hours, { at: Date.now(), data });
  return data;
}

export async function fetchPrecipHistoryBounds(): Promise<PrecipHistoryBounds> {
  const { createServerSupabaseClient } = await import("@/lib/supabase-helpers");
  const client = createServerSupabaseClient();
  const cutoff = new Date(Date.now() - 48 * 3_600_000).toISOString();
  const [first, last] = await Promise.all([
    client.from("station_history").select("measured_at").gte("measured_at", cutoff).order("measured_at", { ascending: true }).limit(1).maybeSingle(),
    client.from("station_history").select("measured_at").gte("measured_at", cutoff).order("measured_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (first.error || last.error) throw first.error ?? last.error;
  if (!first.data?.measured_at || !last.data?.measured_at) throw new Error("História meraní je prázdna.");
  return { oldest: first.data.measured_at, newest: last.data.measured_at };
}

export async function fetchShmuRangePrecipSums(range: PrecipRange) {
  const bounds = await fetchPrecipHistoryBounds();
  const invalid = validatePrecipRange(range, bounds);
  if (invalid) throw new Error(invalid);
  const [{ createServerSupabaseClient }, { SHMU_STATION_MAP }] = await Promise.all([
    import("@/lib/supabase-helpers"), import("@/lib/shmu-stations"),
  ]);
  const client = createServerSupabaseClient();
  const rows: HistoryRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("station_history")
      .select("station_id, station_name, measured_at, rain")
      .gt("measured_at", range.from).lte("measured_at", range.to)
      .order("measured_at").order("station_id").range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  const totals = sumPrecipRange(rows, range);
  const stations = totals.complete.flatMap((total) => {
    const station = SHMU_STATION_MAP[Number.parseInt(total.id.replace(/^shmu-/, ""), 10)];
    return station ? [{ ...total, lat: station.lat, lon: station.lon }] : [];
  });
  if (!stations.length) throw new Error("Pre zvolené obdobie nemá žiadna stanica úplnú sériu meraní. Zvoľte kratšie obdobie.");
  return {
    stations, label: precipRangeLabel(range), range,
    incomplete: totals.incomplete,
    note: `${stations.length} staníc s úplnou históriou${totals.incomplete ? ` · ${totals.incomplete} vynechaných: chýbajú merania` : ""} · orientačný úhrn`,
  };
}
