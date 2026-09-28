import { useEffect, useRef, useState } from "react";
import { ingestStrikes, listRecentStrikes, listStrikesInBox } from "@/lib/lightning.functions";

export type Strike = { id: string; lat: number; lon: number; time: number; okres?: string | null };

/** stable identity so a strike stored on the server and the live one merge into a single dot */
function strikeKey(time: number, lat: number, lon: number): string {
  return `${Math.floor(time / 1000)}:${lat.toFixed(3)}:${lon.toFixed(3)}`;
}

// Blitzortung LZW-like decoder (community-known format for their public WS)
function blitzDecode(b: string): string {
  const e: Record<number, string> = {};
  const d = b.split("");
  let c = d[0];
  let f = c;
  const g: string[] = [c];
  let h = 256;
  for (let n = 1; n < d.length; n++) {
    const code = d[n].charCodeAt(0);
    const a = 256 > code ? d[n] : e[code] ? e[code] : f + c;
    g.push(a);
    c = a.charAt(0);
    e[h] = f + c;
    h++;
    f = a;
  }
  return g.join("");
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
    const load = persist
      ? listRecentStrikes()
      : listStrikesInBox({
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
      // ws3 má momentálne neplatný certifikát — pripájame sa len na ws1/ws2
      const server = 1 + Math.floor(Math.random() * 2);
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
          const decoded = blitzDecode(typeof ev.data === "string" ? ev.data : "");
          const obj = JSON.parse(decoded) as { lat?: number; lon?: number; time?: number };
          if (typeof obj.lat !== "number" || typeof obj.lon !== "number") return;
          if (obj.lat < boxRef.current.minLat || obj.lat > boxRef.current.maxLat) return;
          if (obj.lon < boxRef.current.minLon || obj.lon > boxRef.current.maxLon) return;
          if (acceptRef.current && !acceptRef.current(obj.lat, obj.lon)) return;
          const t = obj.time ? Math.floor(obj.time / 1_000_000) : Date.now();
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
