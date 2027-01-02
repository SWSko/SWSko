import {
  isOfficialPrecipLabel,
  officialPrecipHours,
  parseBratislavaInput,
  precipRangeLabel,
  sumPrecipRangeTolerant,
  validatePrecipRange,
  type PrecipRange,
  type PrecipHistoryBounds,
} from "./precip-range";
import { dropIncompleteStations } from "./precip-check";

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
  /** 24 h: stanice vynechané pre výpadok hodinových meraní */
  dropped?: Array<{ name: string; missing: number }>;
};

const URL_BASE = "https://www.shmu.sk/sk/?id=hydro_zra_all&page=1&uhrny=";

const STATION_RE =
  /\{nazov:'(.*?)',lat:([\d.]+),lon:([\d.]+),ids:'.*?',value:'(.*?)',uid:'(.*?)'\}/g;

/** Stanice z HTML stránky SHMÚ; chýbajúca hodnota zostáva NaN. */
function parseStations(html: string): ShmuPrecipStation[] {
  const stations: ShmuPrecipStation[] = [];
  for (const m of html.matchAll(STATION_RE)) {
    const [, rawName, lat, lon, value, uid] = m;
    const la = Number.parseFloat(lat ?? "");
    const lo = Number.parseFloat(lon ?? "");
    if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
    // názov má tvar „11060 - Osturňa“ — číselný indikatív odrežeme
    const name = (rawName ?? "").replace(/^\d+\s*-\s*/, "").trim();
    const mm = Number.parseFloat((value ?? "").replace(",", "."));
    stations.push({ id: uid ?? name, name, lat: la, lon: lo, mm });
  }
  return stations;
}

function parseLabel(html: string): string | null {
  return html.match(/Úhrny zrážok za[^<]*/)?.[0]?.trim() ?? null;
}

const cache = new Map<number, { at: number; data: ShmuPrecipResult }>();
const TTL_MS = 5 * 60_000;
const HOUR_MS = 3_600_000;

/** Stránka SHMÚ s úhrnom za `hours` hodín k času `end`; null, ak taký úhrn nemá. */
export async function fetchPrecipPage(hours: number, end: number, signal: AbortSignal) {
  const res = await fetch("https://www.shmu.sk/sk/?page=1&id=hydro_zra_all", {
    method: "POST",
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; SWS/1.0)",
      "content-type": "application/x-www-form-urlencoded",
    },
    body: `uhrny=${hours}&dt=${end / 1000}`,
    signal,
  });
  if (!res.ok) return null;
  const html = await res.text();
  if (!isOfficialPrecipLabel(parseLabel(html), hours, new Date(end).toISOString())) return null;
  return parseStations(html).filter((s) => Number.isFinite(s.mm));
}

const hourCache = new Map<number, { at: number; ids: ReadonlySet<string> }>();

/** Id staníc, ktoré nahlásili hodinu končiacu o `end`; null, ak sa to nedá overiť. */
async function hourReporters(end: number, signal: AbortSignal) {
  const hit = hourCache.get(end);
  // staršie hodiny sa už nemenia, do čerstvých môžu merania ešte dôjsť
  if (hit && (end < hit.at - 3 * HOUR_MS || Date.now() - hit.at < TTL_MS)) return hit.ids;
  try {
    const stations = await fetchPrecipPage(1, end, signal);
    if (!stations?.length) return null;
    const ids = new Set(stations.map((s) => s.id));
    hourCache.set(end, { at: Date.now(), ids });
    return ids;
  } catch {
    return null;
  }
}

/** Z 24 h úhrnu k času `end` vynechá stanice s výpadkom hodinových meraní. */
async function checkDay(stations: ShmuPrecipStation[], end: number) {
  for (const at of hourCache.keys()) if (at < Date.now() - 50 * HOUR_MS) hourCache.delete(at);
  const signal = AbortSignal.timeout(12_000);
  const hours: Array<ReadonlySet<string> | null> = [];
  for (let i = 0; i < 24; i += 6)
    hours.push(
      ...(await Promise.all(
        Array.from({ length: 6 }, (_, k) => hourReporters(end - (i + k) * HOUR_MS, signal)),
      )),
    );
  return dropIncompleteStations(stations, hours);
}

/** Koniec obdobia z popisu SHMÚ („… k dátumu a času 23.12.2026 10:00“). */
function labelEnd(label: string | null): number | null {
  const m = label?.match(/(\d+)\.(\d+)\.(\d{4}) (\d+):(\d+)/);
  if (!m) return null;
  const pad = (value: string | undefined) => (value ?? "").padStart(2, "0");
  const iso = parseBratislavaInput(`${m[3]}-${pad(m[2])}-${pad(m[1])}T${pad(m[4])}:${pad(m[5])}`);
  return iso ? Date.parse(iso) : null;
}

/** Úhrny zrážok za posledných `hours` hodín pre všetky stanice SHMÚ. */
export async function fetchShmuPrecipSums(hours: 1 | 6 | 24): Promise<ShmuPrecipResult> {
  const hit = cache.get(hours);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  const res = await fetch(`${URL_BASE}${hours}`, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; SWS/1.0)" },
  });
  if (!res.ok) throw new Error(`SHMÚ ${res.status}`);
  const html = await res.text();

  const label = parseLabel(html);
  const end = hours === 24 ? labelEnd(label) : null;
  let data: ShmuPrecipResult;
  if (hours === 24) {
    const measured = parseStations(html).filter((s) => Number.isFinite(s.mm));
    const checked = end ? await checkDay(measured, end) : { stations: measured, dropped: [] };
    data = { stations: checked.stations, label, dropped: checked.dropped };
  } else {
    data = {
      stations: parseStations(html).map((s) => (Number.isFinite(s.mm) ? s : { ...s, mm: 0 })),
      label,
    };
  }
  const { stations } = data;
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

/**
 * Oficiálny úhrn SHMÚ k zvolenej celej hodine z celej zrážkomernej siete.
 * SHMÚ ho ponúka asi deň dozadu; ak obdobie nemá, vráti stránku s iným
 * časom – vtedy sa vráti null a úhrn sa zloží z archívu minútových meraní.
 */
export async function fetchShmuOfficialRange(range: PrecipRange) {
  const hours = officialPrecipHours(range);
  if (!hours) return null;
  try {
    const end = Date.parse(range.to);
    const measured = await fetchPrecipPage(hours, end, AbortSignal.timeout(15_000));
    if (!measured?.length) return null;
    const check = hours === 24 ? await checkDay(measured, end) : null;
    const stations = check?.stations ?? measured;
    const dropped = check?.dropped ?? [];
    return {
      stations,
      label: precipRangeLabel(range),
      range,
      incomplete: dropped.length,
      dropped,
      note: [
        "Oficiálny úhrn SHMÚ",
        `${stations.length} zrážkomerných staníc`,
        ...(dropped.length ? [`vynechané pre výpadok meraní: ${dropped.length}`] : []),
        ...(check && check.checked < 24 ? [`overených ${check.checked} z 24 hodín`] : []),
      ].join(" · "),
    };
  } catch {
    return null;
  }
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
  const rows = await loadArchiveRain(range, true);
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
  const totals = sumPrecipRangeTolerant(rows, range);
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
    dropped: [] as Array<{ name: string; missing: number }>,
    note: `${stations.length} staníc${totals.incomplete ? ` · ${totals.incomplete} vynechaných: chýba viac meraní` : ""} · orientačný úhrn`,
  };
}
