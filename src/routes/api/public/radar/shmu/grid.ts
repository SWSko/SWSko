import { createFileRoute } from "@tanstack/react-router";

const FILE_RE = /^\d{8}\/T_[A-Z0-9_]+\d{14}\.hdf$/;

/**
 * Klasifikovaná mriežka zrážok (0 = sucho, 1 = dážď, 2 = silný dážď)
 * z radaru SHMÚ nad výrezom Slovenska, aj so slabými zrážkami (hlásenia majú prísnejší prah).
 */
export const Route = createFileRoute("/api/public/radar/shmu/grid")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const param = url.searchParams.get("f") ?? "";
        try {
          const { cached } = await import("@/lib/server-cache");
          const { listShmuFrames, parseShmuProduct } = await import("@/lib/shmu-radar.server");
          let file = param;
          if (!FILE_RE.test(file)) {
            const frames = await listShmuFrames(1, parseShmuProduct(url.searchParams.get("p")));
            if (!frames.length) return Response.json({ error: "žiadny snímok" }, { status: 502 });
            file = frames[frames.length - 1].file;
          }
          const payload = await cached(`precip-grid:${file}`, 4 * 60 * 1000, async () => {
            const { buildShmuPrecipGrid } = await import("@/lib/precip.server");
            const { MAP_DBZ_MIN } = await import("@/lib/precip-districts");
            const grid = await buildShmuPrecipGrid(file, MAP_DBZ_MIN, true);
            if (!grid) return null;
            const lats = Array.from({ length: grid.rows }, (_, r) =>
              Number(grid.latOf(r).toFixed(5)),
            );
            const lons = Array.from({ length: grid.cols }, (_, c) =>
              Number(grid.lonOf(c).toFixed(5)),
            );
            let bin = "";
            for (let i = 0; i < grid.levels.length; i++) bin += String.fromCharCode(grid.levels[i]);
            let dbzBin = "";
            for (let i = 0; i < grid.dbz.length; i++) dbzBin += String.fromCharCode(grid.dbz[i]);
            return {
              file,
              time: grid.time,
              cols: grid.cols,
              rows: grid.rows,
              lats,
              lons,
              levels: btoa(bin),
              dbz: btoa(dbzBin),
            };
          });
          if (!payload) return Response.json({ error: "bez dát" }, { status: 502 });
          return Response.json(payload, {
            headers: { "cache-control": "public, max-age=240" },
          });
        } catch (e) {
          return Response.json(
            { error: e instanceof Error ? e.message : "chyba" },
            { status: 502 },
          );
        }
      },
    },
  },
});
