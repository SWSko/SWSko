import { useEffect, useRef, useState } from "react";

export type Strike = { id: number; lat: number; lon: number; time: number };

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
export const LIGHTNING_BBOX = { minLat: 47.4, maxLat: 49.8, minLon: 16.5, maxLon: 22.8 };
export const STRIKE_TTL_MS = 15 * 60 * 1000;

/** Live lightning strikes near Slovakia from the Blitzortung public websocket. */
export function useLightning(enabled: boolean): Strike[] {
  const [strikes, setStrikes] = useState<Strike[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const idRef = useRef(0);

  useEffect(() => {
    if (!enabled) {
      if (wsRef.current) {
        try { wsRef.current.close(); } catch { /* ignore */ }
        wsRef.current = null;
      }
      return;
    }
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const server = 1 + Math.floor(Math.random() * 3);
      const ws = new WebSocket(`wss://ws${server}.blitzortung.org/`);
      wsRef.current = ws;
      ws.onopen = () => {
        try { ws.send(JSON.stringify({ a: 111 })); } catch { /* ignore */ }
      };
      ws.onmessage = (ev) => {
        try {
          const decoded = blitzDecode(typeof ev.data === "string" ? ev.data : "");
          const obj = JSON.parse(decoded) as { lat?: number; lon?: number; time?: number };
          if (typeof obj.lat !== "number" || typeof obj.lon !== "number") return;
          if (obj.lat < LIGHTNING_BBOX.minLat || obj.lat > LIGHTNING_BBOX.maxLat) return;
          if (obj.lon < LIGHTNING_BBOX.minLon || obj.lon > LIGHTNING_BBOX.maxLon) return;
          const t = obj.time ? Math.floor(obj.time / 1_000_000) : Date.now();
          const id = ++idRef.current;
          setStrikes((prev) => {
            const cutoff = Date.now() - STRIKE_TTL_MS;
            const next = [...prev, { id, lat: obj.lat!, lon: obj.lon!, time: t }].filter(
              (s) => s.time >= cutoff,
            );
            return next.length > 800 ? next.slice(-800) : next;
          });
        } catch { /* ignore */ }
      };
      ws.onclose = () => {
        if (closed) return;
        reconnectTimer = window.setTimeout(connect, 3000);
      };
      ws.onerror = () => {
        try { ws.close(); } catch { /* ignore */ }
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
        try { wsRef.current.close(); } catch { /* ignore */ }
        wsRef.current = null;
      }
    };
  }, [enabled]);

  return strikes;
}