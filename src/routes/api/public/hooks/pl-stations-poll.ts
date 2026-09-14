import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Obnova staničných meraní (IMGW, Poľsko) a zápis do histórie — každú hodinu. */
export const Route = createFileRoute("/api/public/hooks/pl-stations-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("pl-stations-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { fetchImgwReadings } = await import("@/lib/imgw-current.server");

          const readings = await fetchImgwReadings();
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
            .from("pl_station_history")
            .upsert(rows, { onConflict: "station_id,measured_at" });
          if (error) throw new Error(error.message);

          const { detectPlWeather } = await import("@/lib/pl-auto.server");
          const auto = await detectPlWeather(supabaseAdmin, readings);

          return { stations: readings.length, saved: rows.length, auto };
        });
      },
    },
  },
});
