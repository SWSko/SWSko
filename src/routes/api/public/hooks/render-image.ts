import { createFileRoute } from "@tanstack/react-router";
import { cronSecretOk } from "@/lib/job-runs.server";

/**
 * Vygeneruje jednu grafiku (radar / hlásenia / blesky) a vráti PNG.
 *
 * Existuje preto, aby sa každý obrázok kreslil vo vlastnej požiadavke —
 * generovanie viacerých máp naraz prekračovalo výpočtový limit servera
 * a celá úloha spadla bez záznamu.
 */
export const Route = createFileRoute("/api/public/hooks/render-image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await cronSecretOk(request))) {
          return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        }
        let kind = "radar";
        try {
          const body = (await request.json()) as { kind?: string };
          kind = body.kind ?? "radar";
        } catch {
          /* prázdne telo — necháme radar */
        }
        try {
          const origin = process.env["SITE_URL"] ?? "https://swsko.sk";
          const render = await import("@/lib/social-render.server");

          let out: { png: Uint8Array; filename: string; label: string };
          if (kind === "reports") {
            out = await render.renderReportsPng(origin, await render.loadRecentReports());
          } else if (kind === "lightning") {
            out = await render.renderLightningPng(origin, await render.loadLightning(origin));
          } else if (kind === "radar") {
            try {
              out = await render.renderRadarPng(origin);
            } catch (radarError) {
              console.warn("Full radar render failed, using reliable fallback", {
                message: radarError instanceof Error ? radarError.message : String(radarError),
              });
              const { renderRadarMapPng } = await import("@/lib/radar-image.server");
              const fallback = await renderRadarMapPng(origin, { radar: true });
              out = {
                png: fallback.png,
                filename: `sws-radar-${Date.now()}.png`,
                label: "radar",
              };
            }
          } else {
            return Response.json({ ok: false, error: "Neznámy typ obrázka." }, { status: 400 });
          }

          return new Response(new Uint8Array(out.png), {
            headers: {
              "content-type": "image/png",
              "x-filename": out.filename,
              "x-label": out.label,
              "cache-control": "no-store",
            },
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          console.error("Facebook image render failed", { kind, message });
          return Response.json({ ok: false, error: message, kind }, { status: 500 });
        }
      },
    },
  },
});
