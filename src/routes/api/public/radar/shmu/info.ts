import { createFileRoute } from "@tanstack/react-router";

/** Diagnostika čítania radarových dát SHMÚ. */
export const Route = createFileRoute("/api/public/radar/shmu/info")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const t0 = Date.now();
        try {
          const { listShmuFrames, fetchShmuGrid, parseShmuProduct } =
            await import("@/lib/shmu-radar.server");
          const product = parseShmuProduct(new URL(request.url).searchParams.get("p"));
          const frames = await listShmuFrames(4, product);
          if (!frames.length)
            return Response.json({ ok: false, error: "prázdny výpis" }, { status: 502 });
          const latest = frames[frames.length - 1];
          const grid = await fetchShmuGrid(latest.file);
          let min = Infinity;
          let max = -Infinity;
          let valid = 0;
          for (let i = 0; i < grid.dbz.length; i++) {
            const v = grid.dbz[i];
            if (!Number.isFinite(v)) continue;
            valid++;
            if (v < min) min = v;
            if (v > max) max = v;
          }
          return Response.json({
            ok: true,
            frames: frames.map((f) => f.time),
            product,
            latest,
            grid: { cols: grid.cols, rows: grid.rows, bounds: grid.bounds },
            dbz: { min: valid ? min : null, max: valid ? max : null, validCells: valid },
            ms: Date.now() - t0,
          });
        } catch (e) {
          return Response.json(
            { ok: false, error: e instanceof Error ? e.message : String(e), ms: Date.now() - t0 },
            { status: 502 },
          );
        }
      },
    },
  },
});
