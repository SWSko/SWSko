import { allRows } from "@/lib/all-rows";
import { SNOW_JAV } from "./snow";
/**
 * Serverové generovanie grafík pre sociálne siete.
 *
 * Používa presne ten istý kód ako ručné sťahovanie na webe (report-image,
 * radar-image, lightning-image) — len ho spúšťa nad shimom Canvas 2D API,
 * takže automatické príspevky vyzerajú identicky ako ručné exporty.
 */
import { createServerCanvasEnvironment } from "@/lib/canvas2d.server";
import {
  computeStormCells,
  cellLabel,
  isNearSlovakia,
  type StormCell,
  type StrikePoint,
} from "@/lib/storm-cells";
import type { Report } from "@/lib/reports.functions";

const REPORTS_WINDOW_MIN = 45;
/** okno pre blesky – rovnaké ako na mape bleskov */
const LIGHTNING_WINDOW_MIN = 15;

export type RenderedPng = { png: Uint8Array; filename: string; label: string };

async function toPng(result: { blob: Blob }): Promise<Uint8Array> {
  return new Uint8Array(await result.blob.arrayBuffer());
}

/** Hlásenia za posledných 45 minút (rovnaký výber ako na webe). */
export async function loadRecentReports(): Promise<Report[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const cutoff = new Date(Date.now() - REPORTS_WINDOW_MIN * 60_000).toISOString();
  const { data } = await supabaseAdmin
    .from("reports")
    .select(
      "id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_id, author_name, lat, lon, created_at, is_auto",
    )
    .neq("typ_javu", SNOW_JAV)
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false })
    .limit(1000);
  return (data ?? []) as unknown as Report[];
}

/** Výboje za posledných 15 minút + búrkové bunky s popisom okresov. */
export async function loadLightning(
  origin: string,
): Promise<{ strikes: StrikePoint[]; cells: StormCell[] }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const cutoff = new Date(Date.now() - LIGHTNING_WINDOW_MIN * 60_000).toISOString();
  const data = await allRows((from, to) =>
    supabaseAdmin
      .from("lightning_strikes")
      .select("lat, lon, struck_at")
      .gte("struck_at", cutoff)
      .order("struck_at", { ascending: false })
      .order("id")
      .range(from, to),
  ).catch(() => []);
  const strikes: StrikePoint[] = data
    .map((s) => ({
      lat: Number(s.lat),
      lon: Number(s.lon),
      time: new Date(s.struck_at as string).getTime(),
    }))
    // do grafiky len výboje nad SR a tesne pri hraniciach
    .filter((s) => isNearSlovakia(s.lat, s.lon));

  let cells = computeStormCells(strikes).filter((c) => isNearSlovakia(c.center[0], c.center[1]));

  try {
    const { loadDistricts, resolveOkres } = await import("@/lib/lightning.server");
    const districts = await loadDistricts(origin);
    cells = cells.map((c) => ({
      ...c,
      label: cellLabel(c, (lat, lon) => resolveOkres(districts, lat, lon)),
    }));
  } catch {
    /* popis okresov je len doplnok */
  }
  return { strikes, cells };
}

function stamp(prefix: string): string {
  const d = new Date();
  const parts = new Intl.DateTimeFormat("sk-SK", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `sws-${prefix}-${get("year")}${get("month")}${get("day")}-${get("hour")}${get("minute")}-fb-1200x1200.png`;
}

/** Radarová grafika – identická s tlačidlom „Stiahnuť obrázok“ na /radar. */
export async function renderRadarPng(origin: string): Promise<RenderedPng> {
  const environment = await createServerCanvasEnvironment(origin);
  const { renderRadarImage } = await import("@/lib/radar-image");
  return {
    png: await toPng(await renderRadarImage(environment)),
    filename: stamp("radar"),
    label: "radar",
  };
}

/** Prehľad hlásení – identický s exportom na mape hlásení. */
export async function renderReportsPng(origin: string, reports: Report[]): Promise<RenderedPng> {
  const environment = await createServerCanvasEnvironment(origin);
  const { renderReportsImage } = await import("@/lib/report-image");
  return {
    png: await toPng(await renderReportsImage(reports, environment)),
    filename: stamp("hlasenia"),
    label: "hlásenia",
  };
}

/** Mapa bleskov a búrkových buniek – identická s exportom na /blesky. */
export async function renderLightningPng(
  origin: string,
  input: { cells: StormCell[]; strikes: StrikePoint[] },
): Promise<RenderedPng> {
  const environment = await createServerCanvasEnvironment(origin);
  const { renderLightningImage } = await import("@/lib/lightning-image");
  return {
    png: await toPng(
      await renderLightningImage(
        {
          cells: input.cells,
          strikes: input.strikes,
          windowMinutes: LIGHTNING_WINDOW_MIN,
        },
        environment,
      ),
    ),
    filename: stamp("blesky"),
    label: "blesky",
  };
}
