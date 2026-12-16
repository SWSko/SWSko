import {
  precipRangeLabel,
  sumPrecipRange,
  validatePrecipRange,
  type PrecipRange,
  type PrecipHistoryBounds,
} from "./precip-range";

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

  const { createServerSupabaseClient } = await import("@/lib/supabase-helpers");
  const supabase = createServerSupabaseClient();
  const { data: newest, error: newestError } = await supabase
    .from("station_history")
    .select("measured_at")
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (newestError || !newest?.measured_at) throw newestError ?? new Error("História je prázdna.");

  const end = new Date(newest.measured_at).getTime();
  const alignedEnd = Math.floor(end / 600_000) * 600_000;
  const selected = await fetchShmuRangePrecipSums({
    from: new Date(alignedEnd - hours * 3_600_000).toISOString(),
    to: new Date(alignedEnd).toISOString(),
  });
  const stations = selected.stations;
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
    label: `Úhrny za ${hours} h k ${measured} · ${selected.note}`,
  };
  if (stations.length) cache.set(hours, { at: Date.now(), data });
  return data;
}

export async function fetchPrecipHistoryBounds(): Promise<PrecipHistoryBounds> {
  const { createServerSupabaseClient } = await import("@/lib/supabase-helpers");
  const client = createServerSupabaseClient();
  const cutoff = new Date(
    Math.ceil((Date.now() - 48 * 3_600_000) / 600_000) * 600_000,
  ).toISOString();
  const [first, last] = await Promise.all([
    client
      .from("station_history")
      .select("measured_at")
      .gte("measured_at", cutoff)
      .order("measured_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
    client
      .from("station_history")
      .select("measured_at")
      .gte("measured_at", cutoff)
      .order("measured_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (first.error || last.error) throw first.error ?? last.error;
  if (!first.data?.measured_at || !last.data?.measured_at)
    throw new Error("História meraní je prázdna.");
  return {
    oldest: new Date(Date.parse(cutoff) + 600_000).toISOString(),
    newest: new Date(
      Math.floor(Date.parse(last.data.measured_at) / 600_000) * 600_000,
    ).toISOString(),
  };
}

export async function fetchShmuRangePrecipSums(range: PrecipRange) {
  const bounds = await fetchPrecipHistoryBounds();
  const invalid = validatePrecipRange(range, bounds);
  if (invalid) throw new Error(invalid);
  const [{ loadArchiveRain }, { SHMU_STATION_MAP }] = await Promise.all([
    import("@/lib/shmu-rain-archive.server"),
    import("@/lib/shmu-stations"),
  ]);
  // Old snapshots contain rolling sums at rounded times, not exact intervals.
  // Use validated archive intervals rather than mix incompatible rain values.
  const rows = await loadArchiveRain(range);
  const present = new Set(rows.map((row) => row.station_id));
  for (const [id, station] of Object.entries(SHMU_STATION_MAP)) {
    if (!present.has(`shmu-${id}`))
      rows.push({
        station_id: `shmu-${id}`,
        station_name: station.name,
        measured_at: range.to,
        rain: null,
      });
  }
  const totals = sumPrecipRange(rows, range);
  const stations = totals.complete.flatMap((total) => {
    const station = SHMU_STATION_MAP[Number.parseInt(total.id.replace(/^shmu-/, ""), 10)];
    return station ? [{ ...total, lat: station.lat, lon: station.lon }] : [];
  });
  if (!stations.length)
    throw new Error(
      "Pre zvolené obdobie nemá žiadna stanica úplnú sériu meraní. Zvoľte kratšie obdobie.",
    );
  return {
    stations,
    label: precipRangeLabel(range),
    range,
    incomplete: totals.incomplete,
    note: `${stations.length} staníc s úplnou históriou${totals.incomplete ? ` · ${totals.incomplete} vynechaných: chýbajú merania` : ""} · orientačný úhrn`,
  };
}
