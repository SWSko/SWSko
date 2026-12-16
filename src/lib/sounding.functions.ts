import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { SOUNDING_STATIONS } from "@/lib/sounding-stations";

export type SoundingLevel = {
  p: number;
  h: number | null;
  t: number | null;
  td: number | null;
  rh: number | null;
  mixr: number | null;
  dir: number | null;
  spd: number | null;
};

export type SoundingIndex = { code: string; label: string; value: number; unit: string };

export type SoundingResult = {
  available: boolean;
  stationId: string;
  stationTitle: string;
  day: string;
  hour: number;
  levels: SoundingLevel[];
  indices: SoundingIndex[];
};

const STATION_IDS = new Set([
  "11035",
  "11747",
  "11520",
  "12843",
  "11952",
  "12425",
  "14015",
  "14240",
]);

function num(raw: string): number | null {
  const v = Number(raw.trim());
  return Number.isFinite(v) ? v : null;
}

function decode(s: string): string {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function parseSounding(html: string): {
  levels: SoundingLevel[];
  indices: SoundingIndex[];
  title: string;
} {
  const title = decode(/<H3>([^<]*)<\/H3>/i.exec(html)?.[1] ?? "");

  const block = /<PRE>([\s\S]*?)<\/PRE>/i.exec(html)?.[1] ?? "";
  const levels: SoundingLevel[] = [];
  for (const line of block.split("\n")) {
    if (line.length < 40) continue;
    const cols = line.trim().split(/\s+/);
    if (cols.length < 8) continue;
    const p = num(cols[0]!);
    if (p == null || p <= 0 || p > 1100) continue;
    levels.push({
      p,
      h: num(cols[1]!),
      t: num(cols[2]!),
      td: num(cols[3]!),
      rh: num(cols[4]!),
      mixr: num(cols[5]!),
      dir: num(cols[6]!),
      // Wyoming BUFR uvádza rýchlosť v uzloch; v aplikácii držíme jednotne m/s.
      spd: num(cols[7]!) == null ? null : Number(cols[7]!.trim()) * 0.514444,
    });
  }

  const indices: SoundingIndex[] = [];
  const rowRe =
    /<TR>\s*<TD>([^<]*)<\/TD>\s*<TD>([^<]*)<\/TD>\s*<TD[^>]*>([^<]*)<\/TD>\s*<TD>([^<]*)<\/TD>/gi;
  let m: RegExpExecArray | null;
  while ((m = rowRe.exec(html))) {
    const value = num(m[3] ?? "");
    if (value == null) continue;
    indices.push({
      code: decode(m[1] ?? ""),
      label: decode(m[2] ?? ""),
      value,
      unit: decode(m[4] ?? ""),
    });
  }

  return { levels, indices, title };
}

const MANDATORY = [1000, 925, 850, 700, 500, 400, 300, 250, 200, 150, 100];

/** Zredukuje vysokorozlišovací profil (tisíce hladín) na čitateľných ~400 bodov. */
function thin(levels: SoundingLevel[]): SoundingLevel[] {
  if (levels.length <= 400) return levels;
  const out: SoundingLevel[] = [];
  let lastP = Infinity;
  levels.forEach((l, i) => {
    const near = MANDATORY.some((p) => Math.abs(l.p - p) < 1.5);
    const step = l.p > 500 ? 3 : l.p > 200 ? 2 : 1;
    if (i === 0 || i === levels.length - 1 || near || lastP - l.p >= step) {
      out.push(l);
      lastP = l.p;
    }
  });
  return out;
}

export async function fetchSounding(
  stationId: string,
  day: string,
  hour: number,
): Promise<SoundingResult> {
  const hh = String(hour).padStart(2, "0");
  return cached(`sounding:${stationId}:${day}:${hh}`, 30 * 60_000, async () => {
    const url = `https://weather.uwyo.edu/wsgi/sounding?datetime=${encodeURIComponent(
      `${day} ${hh}:00:00`,
    )}&id=${stationId}&type=TEXT:LIST&src=BUFR`;

    const empty: SoundingResult = {
      available: false,
      stationId,
      stationTitle: "",
      day,
      hour,
      levels: [],
      indices: [],
    };

    let html = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, { headers: { accept: "text/html" } });
        if (res.ok) {
          html = await res.text();
          break;
        }
      } catch {
        // skúsime znova
      }
    }
    if (!html || /Unable to retrieve the data/i.test(html)) return empty;

    const { levels, indices, title } = parseSounding(html);
    if (levels.length < 5) return empty;
    return {
      available: true,
      stationId,
      stationTitle: title,
      day,
      hour,
      levels: thin(levels),
      indices,
    };
  });
}

async function assertStaff(context: { supabase: { rpc: Function }; userId: string }) {
  const [admin, moderator] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "moderator" }),
  ]);
  if (!admin?.data && !moderator?.data) throw new Error("Nemáš oprávnenie.");
}

function validate(input: { stationId: string; day: string; hour: number }) {
  if (!STATION_IDS.has(input?.stationId)) throw new Error("Neznáma stanica.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input?.day ?? "")) throw new Error("Neplatný dátum.");
  const hour = Number(input.hour);
  if (hour !== 0 && hour !== 12) throw new Error("Podporované sú len termíny 00Z a 12Z.");
  return { stationId: input.stationId, day: input.day, hour };
}

/** Jedno konkrétne meranie (stanica + deň + termín). */
export const getSounding = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(validate)
  .handler(async ({ data, context }): Promise<SoundingResult> => {
    await assertStaff(context as never);
    setResponseHeader("Cache-Control", "private, max-age=300");
    return fetchSounding(data.stationId, data.day, data.hour);
  });

/** Najnovšie dostupné meranie — skúsi posledné 4 termíny dozadu. */
export const getLatestSounding = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { stationId: string }) => {
    if (!STATION_IDS.has(input?.stationId)) throw new Error("Neznáma stanica.");
    return { stationId: input.stationId };
  })
  .handler(async ({ data, context }): Promise<SoundingResult> => {
    await assertStaff(context as never);
    setResponseHeader("Cache-Control", "private, max-age=300");

    const now = new Date();
    let slot = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    slot.setUTCHours(now.getUTCHours() >= 12 ? 12 : 0);

    let last: SoundingResult | null = null;
    for (let i = 0; i < 4; i++) {
      const day = slot.toISOString().slice(0, 10);
      const hour = slot.getUTCHours();
      const res = await fetchSounding(data.stationId, day, hour);
      if (res.available) return res;
      last = res;
      slot = new Date(slot.getTime() - 12 * 3600_000);
    }
    return (
      last ?? {
        available: false,
        stationId: data.stationId,
        stationTitle: "",
        day: slot.toISOString().slice(0, 10),
        hour: slot.getUTCHours(),
        levels: [],
        indices: [],
      }
    );
  });

function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const radians = Math.PI / 180;
  const dLat = (b.lat - a.lat) * radians;
  const dLon = (b.lon - a.lon) * radians;
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

/** Najbližšie dostupné sondáže rovnakého termínu na regionálne porovnanie. */
export const getSoundingComparison = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(validate)
  .handler(async ({ data, context }): Promise<SoundingResult[]> => {
    await assertStaff(context as never);
    setResponseHeader("Cache-Control", "private, max-age=300");
    const selected = SOUNDING_STATIONS.find((station) => station.id === data.stationId);
    if (!selected) return [];
    const nearest = SOUNDING_STATIONS.filter((station) => station.id !== selected.id)
      .sort((a, b) => distanceKm(selected, a) - distanceKm(selected, b))
      .slice(0, 4);
    const results = await Promise.all(
      nearest.map((station) => fetchSounding(station.id, data.day, data.hour)),
    );
    return results.filter((result) => result.available).slice(0, 3);
  });
