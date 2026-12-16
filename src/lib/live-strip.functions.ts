import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { setResponseHeader } from "@tanstack/react-start/server";
import { isCountryCode, type CountryCode } from "@/lib/countries";
import { edgeCached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";
import { districtList } from "@/lib/district-lookup";

/** Jedna položka živého pásu na úvodnej stránke. */
export type LiveStripItem = {
  kind: "strikes" | "gust" | "warmest" | "coldest" | "precip" | "fog";
  /** názov stanice / oblasti */
  name: string;
  /** sformátovaná hodnota (napr. „39 km/h", „21,4 °C") */
  value: string;
};

export type LiveStrip = {
  country: CountryCode;
  items: LiveStripItem[];
};

const BBOX: Record<
  CountryCode,
  { minLat: number; maxLat: number; minLon: number; maxLon: number }
> = {
  SK: { minLat: 47.4, maxLat: 49.8, minLon: 16.5, maxLon: 22.8 },
  CZ: { minLat: 48.2, maxLat: 51.3, minLon: 11.8, maxLon: 19.2 },
  AT: { minLat: 45.9, maxLat: 49.6, minLon: 9.0, maxLon: 17.8 },
  PL: { minLat: 48.6, maxLat: 55.3, minLon: 13.5, maxLon: 24.7 },
  HU: { minLat: 45.3, maxLat: 49.0, minLon: 15.6, maxLon: 23.3 },
};

function fmtTemp(t: number): string {
  return `${t.toFixed(1).replace(".", ",")} °C`;
}

function fmtNum(n: number): string {
  return String(Math.round(n)).replace(".", ",");
}

async function strikeSummary(
  country: CountryCode,
): Promise<{ count: number; region: string | null }> {
  try {
    const supabase = createServerSupabaseClient();
    const since = new Date(Date.now() - 15 * 60_000).toISOString();
    const b = BBOX[country];
    const { data, error } = await supabase
      .from("lightning_strikes")
      .select("okres")
      .gte("struck_at", since)
      .gte("lat", b.minLat)
      .lte("lat", b.maxLat)
      .gte("lon", b.minLon)
      .lte("lon", b.maxLon)
      .limit(3000);
    if (error || !data?.length) return { count: 0, region: null };
    // obdĺžnik zachytí aj susedné krajiny – rátame len výboje v okresoch tejto krajiny
    const own = new Set(districtList(country).map((d) => d.name));
    const counts = new Map<string, number>();
    let total = 0;
    for (const r of data) {
      if (!r.okres || !own.has(r.okres)) continue;
      total++;
      counts.set(r.okres, (counts.get(r.okres) ?? 0) + 1);
    }
    let region: string | null = null;
    let best = 0;
    for (const [k, v] of counts) {
      if (v > best) {
        best = v;
        region = k;
      }
    }
    return { count: total, region };
  } catch {
    return { count: 0, region: null };
  }
}

async function buildSk(items: LiveStripItem[]): Promise<void> {
  const [{ fetchShmuReadings }, { fetchGustsWindow }, { fetchShmuPrecipSums }] = await Promise.all([
    import("@/lib/shmu-current.server"),
    import("@/lib/shmu-wind.server"),
    import("@/lib/shmu-precip-sums.server"),
  ]);
  const [readings, gusts, precip] = await Promise.all([
    fetchShmuReadings().catch(() => []),
    fetchGustsWindow(10).catch(() => []),
    fetchShmuPrecipSums(1).catch(() => null),
  ]);

  const gust = gusts.reduce<(typeof gusts)[number] | null>(
    (acc, g) => (g.gust > (acc?.gust ?? -1) ? g : acc),
    null,
  );
  if (gust && gust.gust >= 5) {
    items.push({ kind: "gust", name: gust.name, value: `${fmtNum(gust.gust * 3.6)} km/h` });
  }

  // rovnaký výber ako mapa teplôt na úvode – bez vysokohorských staníc
  const { isExcludedFromTemp } = await import("@/lib/shmu-stations");
  const ranked = readings.filter((r) => (r.alt ?? 0) < 1500 && !isExcludedFromTemp(r.name));
  const warmest = ranked.reduce<(typeof ranked)[number] | null>(
    (acc, r) => (!acc || r.temp > acc.temp ? r : acc),
    null,
  );
  const coldest = ranked.reduce<(typeof ranked)[number] | null>(
    (acc, r) => (!acc || r.temp < acc.temp ? r : acc),
    null,
  );
  if (warmest) items.push({ kind: "warmest", name: warmest.name, value: fmtTemp(warmest.temp) });
  if (coldest) items.push({ kind: "coldest", name: coldest.name, value: fmtTemp(coldest.temp) });

  const topRain = precip?.stations.reduce<(typeof precip.stations)[number] | null>(
    (acc, s) => (s.mm > (acc?.mm ?? 0) ? s : acc),
    null,
  );
  if (topRain && topRain.mm >= 0.5) {
    items.push({
      kind: "precip",
      name: topRain.name,
      value: `${String(topRain.mm).replace(".", ",")} mm/h`,
    });
  }

  const foggy = readings
    .filter((r) => r.visibility != null && r.visibility < 1000)
    .sort((a, b) => (a.visibility ?? 0) - (b.visibility ?? 0))[0];
  if (foggy && foggy.visibility != null) {
    items.push({ kind: "fog", name: foggy.name, value: `${fmtNum(foggy.visibility)} m` });
  }
}

async function buildCz(items: LiveStripItem[]): Promise<void> {
  const { fetchChmiReadings } = await import("@/lib/chmi-current.server");
  const readings = await fetchChmiReadings().catch(() => []);
  const warmest = readings.reduce<(typeof readings)[number] | null>(
    (acc, r) => (!acc || r.temp > acc.temp ? r : acc),
    null,
  );
  const coldest = readings.reduce<(typeof readings)[number] | null>(
    (acc, r) => (!acc || r.temp < acc.temp ? r : acc),
    null,
  );
  const gustiest = readings.reduce<(typeof readings)[number] | null>(
    (acc, r) => ((r.gust ?? -1) > (acc?.gust ?? -1) ? r : acc),
    null,
  );
  if (gustiest?.gust != null && gustiest.gust >= 5) {
    items.push({ kind: "gust", name: gustiest.name, value: `${fmtNum(gustiest.gust * 3.6)} km/h` });
  }
  if (warmest) items.push({ kind: "warmest", name: warmest.name, value: fmtTemp(warmest.temp) });
  if (coldest) items.push({ kind: "coldest", name: coldest.name, value: fmtTemp(coldest.temp) });
}

async function buildAt(items: LiveStripItem[]): Promise<void> {
  const { loadAtStations } = await import("@/lib/at-stations.server");
  const payload = await loadAtStations().catch(() => null);
  if (!payload) return;
  if (payload.windiest?.gust != null && payload.windiest.gust >= 5) {
    items.push({
      kind: "gust",
      name: payload.windiest.name,
      value: `${fmtNum(payload.windiest.gust * 3.6)} km/h`,
    });
  }
  if (payload.warmest) {
    items.push({
      kind: "warmest",
      name: payload.warmest.name,
      value: fmtTemp(payload.warmest.temp),
    });
  }
  if (payload.coldest) {
    items.push({
      kind: "coldest",
      name: payload.coldest.name,
      value: fmtTemp(payload.coldest.temp),
    });
  }
}

async function buildPl(items: LiveStripItem[]): Promise<void> {
  const { fetchImgwReadings } = await import("@/lib/imgw-current.server");
  const readings = await fetchImgwReadings().catch(() => []);
  const warmest = readings.reduce<(typeof readings)[number] | null>(
    (acc, r) => (!acc || r.temp > acc.temp ? r : acc),
    null,
  );
  const coldest = readings.reduce<(typeof readings)[number] | null>(
    (acc, r) => (!acc || r.temp < acc.temp ? r : acc),
    null,
  );
  if (warmest) items.push({ kind: "warmest", name: warmest.name, value: fmtTemp(warmest.temp) });
  if (coldest) items.push({ kind: "coldest", name: coldest.name, value: fmtTemp(coldest.temp) });
}

async function buildHu(items: LiveStripItem[]): Promise<void> {
  const { fetchOmszReadings } = await import("@/lib/omsz-current.server");
  const readings = await fetchOmszReadings().catch(() => []);
  const warmest = readings.reduce<(typeof readings)[number] | null>(
    (acc, r) => (!acc || r.temp > acc.temp ? r : acc),
    null,
  );
  const coldest = readings.reduce<(typeof readings)[number] | null>(
    (acc, r) => (!acc || r.temp < acc.temp ? r : acc),
    null,
  );
  const gustiest = readings.reduce<(typeof readings)[number] | null>(
    (acc, r) => ((r.gust ?? -1) > (acc?.gust ?? -1) ? r : acc),
    null,
  );
  if (gustiest?.gust != null && gustiest.gust >= 5) {
    items.push({ kind: "gust", name: gustiest.name, value: `${fmtNum(gustiest.gust * 3.6)} km/h` });
  }
  if (warmest) items.push({ kind: "warmest", name: warmest.name, value: fmtTemp(warmest.temp) });
  if (coldest) items.push({ kind: "coldest", name: coldest.name, value: fmtTemp(coldest.temp) });
}

const BUILDERS: Record<CountryCode, (items: LiveStripItem[]) => Promise<void>> = {
  SK: buildSk,
  CZ: buildCz,
  AT: buildAt,
  PL: buildPl,
  HU: buildHu,
};

async function build(country: CountryCode): Promise<LiveStrip> {
  const items: LiveStripItem[] = [];
  const [strikes] = await Promise.all([strikeSummary(country), BUILDERS[country](items)]);
  if (strikes.count > 0) {
    items.unshift({
      kind: "strikes",
      name: strikes.region ?? "",
      value: String(strikes.count),
    });
  }
  return { country, items };
}

/** Živý pás „čo sa deje práve teraz" pre úvodnú stránku. Cache 60 s. */
export const getLiveStrip = createServerFn({ method: "GET" })
  .validator((input: unknown) => z.object({ country: z.string() }).parse(input))
  .handler(async ({ data }): Promise<LiveStrip> => {
    setResponseHeader("Cache-Control", "public, max-age=60");
    const country: CountryCode = isCountryCode(data.country) ? data.country : "SK";
    try {
      return await edgeCached(`live-strip-${country}`, 60_000, () => build(country), {
        // Prázdny pás môže znamenať aj výpadok zdroja – medzi inštanciami sa nezdieľa.
        shouldStore: (strip) => strip.items.length > 0,
        onSource: (source) => setResponseHeader("X-SWS-Cache", source),
      });
    } catch (err) {
      console.error("getLiveStrip", err);
      return { country, items: [] };
    }
  });
