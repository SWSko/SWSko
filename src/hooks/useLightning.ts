import { useEffect, useRef, useState } from "react";
import { ingestStrikes, listStrikesInBox } from "@/lib/lightning.functions";
import { LIGHTNING_STREAM_NODES, parseLightningMessage } from "@/lib/lightning-stream";

export type Strike = { id: string; lat: number; lon: number; time: number; okres?: string | null };

/** stable identity so a strike stored on the server and the live one merge into a single dot */
function strikeKey(time: number, lat: number, lon: number): string {
  return `${Math.floor(time / 1000)}:${lat.toFixed(3)}:${lon.toFixed(3)}`;
}

// Approximate bounding box for Slovakia + okolie
export const CZ_LIGHTNING_BBOX = { minLat: 48.2, maxLat: 51.3, minLon: 11.8, maxLon: 19.2 };
export const AT_LIGHTNING_BBOX = { minLat: 45.9, maxLat: 49.6, minLon: 9.0, maxLon: 17.8 };
export const PL_LIGHTNING_BBOX = { minLat: 48.6, maxLat: 55.3, minLon: 13.5, maxLon: 24.7 };
export const HU_LIGHTNING_BBOX = { minLat: 45.3, maxLat: 49.0, minLon: 15.6, maxLon: 23.3 };
export const LIGHTNING_BBOX = { minLat: 47.4, maxLat: 49.8, minLon: 16.5, maxLon: 22.8 };
export const STRIKE_TTL_MS = 15 * 60 * 1000;

/** Live lightning strikes near Slovakia from the Blitzortung public websocket. */
export function useLightning(
  enabled: boolean,
  persist = false,
  resolveOkres?: (lat: number, lon: number) => string | null,
  /** doplnkový filter – necháme len výboje nad SR (alebo tesne pri hranici) */
  accept?: (lat: number, lon: number) => boolean,
  /** vlastný rámec oblasti (predvolene Slovensko a okolie) */
  bbox: { minLat: number; maxLat: number; minLon: number; maxLon: number } = LIGHTNING_BBOX,
): Strike[] {
  const [strikes, setStrikes] = useState<Strike[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const bufferRef = useRef<Strike[]>([]);
  const resolveRef = useRef(resolveOkres);
  resolveRef.current = resolveOkres;
  const acceptRef = useRef(accept);
  acceptRef.current = accept;
  const boxRef = useRef(bbox);
  boxRef.current = bbox;

  // history from the server so a page refresh does not start from an empty map;
  // krajiny mimo SR nemajú vlastný zápis, čítajú výboje podľa rámca oblasti
  const [historyTick, setHistoryTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => setHistoryTick((v) => v + 1), 60_000);
    return () => window.clearInterval(timer);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const box = boxRef.current;
    const load = listStrikesInBox({
          data: {
            minLat: box.minLat,
            maxLat: box.maxLat,
            minLon: box.minLon,
            maxLon: box.maxLon,
          },
        });
    load
      .then((rows) => {
        if (cancelled) return;
        setStrikes((prev) => {
          const cutoff = Date.now() - STRIKE_TTL_MS;
          const merged = new Map<string, Strike>();
          for (const r of rows) {
            if (r.time < cutoff) continue;
            if (acceptRef.current && !acceptRef.current(r.lat, r.lon)) continue;
            merged.set(strikeKey(r.time, r.lat, r.lon), r as Strike);
          }
          for (const s of prev) {
            if (s.time >= cutoff) merged.set(strikeKey(s.time, s.lat, s.lon), s);
          }
          return [...merged.values()].sort((a, b) => a.time - b.time);
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled, persist, historyTick]);

  // batched upload of live strikes
  useEffect(() => {
    if (!enabled || !persist) return;
    const flush = () => {
      const batch = bufferRef.current.splice(0, 500);
      if (!batch.length) return;
      ingestStrikes({
        data: {
          strikes: batch.map((s) => ({
            time: s.time,
            lat: s.lat,
            lon: s.lon,
            okres: resolveRef.current?.(s.lat, s.lon) ?? null,
          })),
        },
      }).catch(() => {});
    };
    const t = window.setInterval(flush, 15_000);
    return () => {
      window.clearInterval(t);
      bufferRef.current = [];
    };
  }, [enabled, persist]);

  useEffect(() => {
    if (!enabled) {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          /* ignore */
        }
        wsRef.current = null;
      }
      return;
    }
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const server = LIGHTNING_STREAM_NODES[Math.floor(Math.random() * LIGHTNING_STREAM_NODES.length)];
      const ws = new WebSocket(`wss://ws${server}.blitzortung.org/`);
      wsRef.current = ws;
      ws.onopen = () => {
        try {
          ws.send(JSON.stringify({ a: 111 }));
        } catch {
          /* ignore */
        }
      };
      ws.onmessage = (ev) => {
        try {
          const obj = parseLightningMessage(typeof ev.data === "string" ? ev.data : "");
          if (!obj) return;
          if (obj.lat < boxRef.current.minLat || obj.lat > boxRef.current.maxLat) return;
          if (obj.lon < boxRef.current.minLon || obj.lon > boxRef.current.maxLon) return;
          if (acceptRef.current && !acceptRef.current(obj.lat, obj.lon)) return;
          const t = obj.time;
          const id = strikeKey(t, obj.lat, obj.lon);
          const strike: Strike = { id, lat: obj.lat, lon: obj.lon, time: t };
          if (persist) bufferRef.current.push(strike);
          setStrikes((prev) => {
            if (prev.some((s) => s.id === id)) return prev;
            const cutoff = Date.now() - STRIKE_TTL_MS;
            const next = [...prev, strike].filter((s) => s.time >= cutoff);
            return next.length > 800 ? next.slice(-800) : next;
          });
        } catch {
          /* ignore */
        }
      };
      ws.onclose = () => {
        if (closed) return;
        reconnectTimer = window.setTimeout(connect, 3000);
      };
      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      };
    };

    connect();
    const cleanup = window.setInterval(() => {
      const cutoff = Date.now() - STRIKE_TTL_MS;
      setStrikes((prev) => prev.filter((s) => s.time >= cutoff));
    }, 30_000);

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      window.clearInterval(cleanup);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          /* ignore */
        }
        wsRef.current = null;
      }
    };
  }, [enabled, persist]);

  return strikes;
}
