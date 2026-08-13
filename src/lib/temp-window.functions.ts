import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";

const TZ = "Europe/Bratislava";

export type WindowStation = {
  id: string;
  name: string;
  lat: number | null;
  lon: number | null;
  temp: number;
  time: string;
};

export type WindowExtremes = {
  mode: "night" | "day";
  from: string;
  to: string;
  stations: WindowStation[];
};

function tzOffsetMs(date: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TZ,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - date.getTime();
}

/** Dátum z lokálneho času (Bratislava) prevedený na skutočný okamih. */
function localTime(base: Date, dayDelta: number, hour: number): Date {
  const off = tzOffsetMs(base);
  const local = new Date(base.getTime() + off);
  const guess = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() + dayDelta,
    hour,
    0,
    0,
  );
  return new Date(guess - tzOffsetMs(new Date(guess)));
}

/**
 * Extrémy za nočné (18:00 → 09:00) alebo denné (06:00 → 21:00) okno.
 * Nočný režim hľadá minimum na stanici, denný maximum.
 */
export const getTempWindowExtremes = createServerFn({ method: "GET" })
  .inputValidator((input: { mode: "night" | "day" }) => ({
    mode: input?.mode === "day" ? ("day" as const) : ("night" as const),
  }))
  .handler(async ({ data }): Promise<WindowExtremes> => {
    setResponseHeader("Cache-Control", "private, max-age=60");
    const now = new Date();
    // noc = uplynulá noc (včera 18:00 → dnes 09:00), deň = dnešok 06:00 → 21:00
    const from = data.mode === "night" ? localTime(now, -1, 18) : localTime(now, 0, 6);
    const end = data.mode === "night" ? localTime(now, 0, 9) : localTime(now, 0, 21);
    const to = new Date(Math.min(end.getTime(), now.getTime()));

    return cached(
      `temp-window:${data.mode}:${from.toISOString()}:${Math.floor(to.getTime() / 300_000)}`,
      5 * 60_000,
      async () => {
        const supabase = createServerSupabaseClient();
        const best = new Map<string, WindowStation>();
        // pokrytie okna: prvé a posledné meranie stanice
        const span = new Map<string, { first: number; last: number }>();
        const pageSize = 1000;
        for (let page = 0; page < 40; page++) {
          const { data: rows } = await supabase
            .from("station_history")
            .select("station_id, station_name, measured_at, temp")
            .gte("measured_at", from.toISOString())
            .lte("measured_at", to.toISOString())
            .not("temp", "is", null)
            .order("measured_at", { ascending: true })
            .range(page * pageSize, page * pageSize + pageSize - 1);
          if (!rows?.length) break;
          for (const r of rows) {
            const temp = Number(r.temp);
            if (!Number.isFinite(temp)) continue;
            const id = String(r.station_id);
            const ts = new Date(r.measured_at as string).getTime();
            const s = span.get(id);
            if (!s) span.set(id, { first: ts, last: ts });
            else {
              if (ts < s.first) s.first = ts;
              if (ts > s.last) s.last = ts;
            }
            const prev = best.get(id);
            const better =
              !prev || (data.mode === "night" ? temp < prev.temp : temp > prev.temp);
            if (!better) continue;
            // id v histórii je v tvare "shmu-11800"
            const numId = Number(id.replace(/\D+/g, ""));
            const meta = Number.isFinite(numId) ? SHMU_STATION_MAP[numId] : undefined;
            best.set(id, {
              id,
              name: (r.station_name as string) ?? meta?.name ?? id,
              lat: meta?.lat ?? null,
              lon: meta?.lon ?? null,
              temp,
              time: r.measured_at as string,
            });
          }
          if (rows.length < pageSize) break;
        }

        // ponecháme len stanice, ktoré merali prakticky celé okno (tolerancia 60 min)
        const tol = 60 * 60_000;
        const complete = [...best.values()].filter((st) => {
          const s = span.get(st.id);
          return (
            !!s && s.first <= from.getTime() + tol && s.last >= to.getTime() - tol
          );
        });
        const stations = (complete.length ? complete : [...best.values()]).sort(
          (a, b) => b.temp - a.temp,
        );
        return { mode: data.mode, from: from.toISOString(), to: to.toISOString(), stations };
      },
    );
  });
