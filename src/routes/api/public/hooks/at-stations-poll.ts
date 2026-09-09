import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Obnova rakúskych staničných meraní (GeoSphere) a zápis do histórie — každých 30 minút. */
export const Route = createFileRoute("/api/public/hooks/at-stations-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("at-stations-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { fetchTawesReadings } = await import("@/lib/tawes-current.server");

          const readings = await fetchTawesReadings();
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
            .from("at_station_history")
            .upsert(rows, { onConflict: "station_id,measured_at" });
          if (error) throw new Error(error.message);

          const { detectAtWeather } = await import("@/lib/at-auto.server");
          const auto = await detectAtWeather(supabaseAdmin, readings);

          return { stations: readings.length, saved: rows.length, auto };
        });
      },
    },
  },
});
