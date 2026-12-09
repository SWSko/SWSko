import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";
import {
  dedupKey,
  detectStorms,
  resolveOkres,
  loadLightningDistricts,
} from "@/lib/lightning.server";
import { LIGHTNING_STREAM_NODES, parseLightningMessage } from "@/lib/lightning-stream";

// Širšia oblasť ako samotné Slovensko — blesky z prihraničia (napr. okolie Viedne)
// potrebujeme pre sekciu „Tu a teraz“. Na mape SR sa aj tak kreslia len tie doma.
// Zahŕňa aj Česko — z rovnakého behu vieme vyhodnotiť búrky pre obe krajiny.
// Rozsah pokrýva všetkých päť krajín webu (SK, CZ, AT, PL, HU) aj prihraničie.
const BBOX = { minLat: 45.3, maxLat: 55.4, minLon: 9.0, maxLon: 24.8 };
/** how long a single poll listens on the Blitzortung stream */
const LISTEN_MS = 25_000;

type Collected = { time: number; lat: number; lon: number };

async function openSocket(): Promise<WebSocket> {
  // Individual Blitzortung nodes refuse the upgrade from time to time, so try
  // all of them before giving up on the run.
  const order = [...LIGHTNING_STREAM_NODES].sort(() => Math.random() - 0.5);
  for (const server of order) {
    try {
      const res = await fetch(`https://ws${server}.blitzortung.org/`, {
        headers: {
          Upgrade: "websocket",
          Origin: "https://map.blitzortung.org",
          "User-Agent": "Mozilla/5.0 (compatible; SWS-lightning/1.0)",
        },
      });
      const ws = (res as unknown as { webSocket?: WebSocket }).webSocket;
      if (!ws) continue;
      (ws as unknown as { accept: () => void }).accept();
      return ws;
    } catch {
      /* try next node */
    }
  }
  throw new Error("WebSocket upgrade failed");
}

/**
 * Blitzortung nodes often drop a fresh connection after a few seconds; keep
 * reconnecting until the whole listening window is used, so a run is not
 * silently empty while storms are active.
 */
async function collectAll(): Promise<Collected[]> {
  const deadline = Date.now() + LISTEN_MS;
  const all: Collected[] = [];
  let attempts = 0;
  while (Date.now() < deadline - 1000 && all.length < 1000 && attempts < 8) {
    attempts++;
    try {
      const ws = await openSocket();
      all.push(...(await collect(ws, deadline - Date.now(), 1000 - all.length)));
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  return all;
}

function collect(ws: WebSocket, listenMs = LISTEN_MS, limit = 1000): Promise<Collected[]> {
  return new Promise((resolve) => {
    const out: Collected[] = [];
    const finish = () => {
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        /* ignore */
      }
      resolve(out);
    };
    const timer = setTimeout(finish, Math.max(0, listenMs));
    ws.addEventListener("message", (ev: MessageEvent) => {
      try {
        const raw = typeof ev.data === "string" ? ev.data : "";
        const obj = parseLightningMessage(raw);
        if (!obj) return;
        if (obj.lat < BBOX.minLat || obj.lat > BBOX.maxLat) return;
        if (obj.lon < BBOX.minLon || obj.lon > BBOX.maxLon) return;
        const time = obj.time;
        out.push({ time, lat: obj.lat, lon: obj.lon });
        if (out.length >= limit) finish();
      } catch {
        /* ignore */
      }
    });
    ws.addEventListener("close", finish);
    ws.addEventListener("error", finish);
    try {
      ws.send(JSON.stringify({ a: 111 }));
    } catch {
      /* ignore */
    }
  });
}

/**
 * Server-side lightning poller. Connects to the Blitzortung stream for a short
 * window, stores every strike above Slovakia and evaluates storm reports, so
 * the map and automatic reports keep working with nobody on the site.
 */
export const Route = createFileRoute("/api/public/hooks/lightning-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("lightning-poll", request, async () => {
          const strikes = await collectAll();
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          let stored = 0;
          if (strikes.length) {
            const origin = new URL(request.url).origin;
            const districts = await loadLightningDistricts(origin);
            const rows = strikes.map((s) => ({
              struck_at: new Date(s.time).toISOString(),
              lat: s.lat,
              lon: s.lon,
              okres:
                resolveOkres(districts, s.lat, s.lon),
              dedup_key: dedupKey(s.time, s.lat, s.lon),
            }));
            const { error } = await supabaseAdmin
              .from("lightning_strikes")
              .upsert(rows, { onConflict: "dedup_key", ignoreDuplicates: true });
            if (error) throw new Error(error.message);
            stored = rows.length;
          }
          await detectStorms(supabaseAdmin);
          // fotky hlásení žijú 24 h – plánovač bleskov beží často, upratovanie sa sem zmestí
          let photosPurged = 0;
          try {
            const { purgeOldReportPhotos } = await import("@/lib/report-photo-purge.server");
            photosPurged = await purgeOldReportPhotos(supabaseAdmin);
          } catch (e) {
            console.error("report-photo-purge", e);
          }
          return { stored, photosPurged, quiet: stored === 0 && photosPurged === 0 };
        });
      },
    },
  },
});
