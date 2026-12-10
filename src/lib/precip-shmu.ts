/**
 * Klientské načítanie zrážkovej mriežky z radaru SHMÚ.
 * Mapa zrážok tak počíta s rovnakými dátami ako automatické hlásenia.
 */
import type { PrecipGrid } from "@/lib/precip-field";

export type ShmuFrame = { file: string; time: number };

/** Dostupné radarové snímky SHMÚ (najnovší posledný). */
export async function fetchShmuFrames(): Promise<ShmuFrame[]> {
  try {
    const res = await fetch("/api/public/radar/shmu/frames");
    if (!res.ok) return [];
    const data = (await res.json()) as { frames?: { file: string; time: string }[] };
    return (data.frames ?? [])
      .map((f) => ({ file: f.file, time: Date.parse(f.time) }))
      .filter((f) => Number.isFinite(f.time));
  } catch {
    return [];
  }
}

/** Mriežka intenzity zrážok pre daný snímok (bez parametra najnovší). */
export async function fetchShmuPrecipGridClient(file?: string): Promise<PrecipGrid | null> {
  try {
    const res = await fetch(
      `/api/public/radar/shmu/grid${file ? `?f=${encodeURIComponent(file)}` : ""}`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      time: string;
      cols: number;
      rows: number;
      lats: number[];
      lons: number[];
      levels: string;
      dbz?: string;
    };
    const bin = atob(data.levels);
    const levels = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) levels[i] = bin.charCodeAt(i);
    if (levels.length !== data.cols * data.rows) return null;
    let dbz: Uint8Array | undefined;
    if (data.dbz) {
      const d = atob(data.dbz);
      dbz = new Uint8Array(d.length);
      for (let i = 0; i < d.length; i++) dbz[i] = d.charCodeAt(i);
      if (dbz.length !== levels.length) dbz = undefined;
    }
    return {
      levels,
      dbz,
      cols: data.cols,
      rows: data.rows,
      latOf: (row: number) => {
        const i = Math.round(row);
        const clamped = Math.min(data.rows - 1, Math.max(0, i));
        const step =
          data.rows > 1 ? data.lats[1] - data.lats[0] : 0;
        return data.lats[clamped] + (row - clamped) * step;
      },
      lonOf: (col: number) => {
        const i = Math.round(col);
        const clamped = Math.min(data.cols - 1, Math.max(0, i));
        const step = data.cols > 1 ? data.lons[1] - data.lons[0] : 0;
        return data.lons[clamped] + (col - clamped) * step;
      },
      time: Date.parse(data.time),
    };
  } catch {
    return null;
  }
}
