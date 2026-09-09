import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Obnova českých staničných meraní (ČHMÚ) a zápis do histórie — každých 30 minút. */
export const Route = createFileRoute("/api/public/hooks/cz-stations-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("cz-stations-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { fetchChmiReadings } = await import("@/lib/chmi-current.server");

          const readings = await fetchChmiReadings();
          if (!readings.length) return { stations: 0, saved: 0 };

          const rows = readings.map((r) => ({
            station_id: r.id,
            station_name: r.name,
            measured_at: r.obsTime,
            temp: r.temp,
            wind: r.wind ?? null,
            gust: r.gust ?? null,
            wind_dir: r.windDir ?? null,
            humidity: r.humidity ?? null,
            pressure: r.pressure ?? null,
            rain: r.rain ?? null,
          }));

          const { error } = await supabaseAdmin
            .from("cz_station_history")
            .upsert(rows, { onConflict: "station_id,measured_at" });
          if (error) throw new Error(error.message);

          const { detectCzWeather } = await import("@/lib/cz-auto.server");
          const auto = await detectCzWeather(supabaseAdmin, readings);

          return { stations: readings.length, saved: rows.length, auto };
        });
      },
    },
  },
});
