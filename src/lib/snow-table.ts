/** Tabuľka hlásení snehu: okresy × nadmorská výška. Spoločná pre stránku aj obrázok. */
export const SNOW_ELEVATION_BANDS = [
  { label: "do 300 m", min: -Infinity, max: 300 },
  { label: "300–600 m", min: 300, max: 600 },
  { label: "600–900 m", min: 600, max: 900 },
  { label: "nad 900 m", min: 900, max: Infinity },
] as const;

export type SnowTablePoint = { okres: string | null; depth: number; elevation?: number | null };
export type SnowTableRow = {
  okres: string;
  max: number;
  cells: Array<{ max: number; n: number } | null>;
};

export function snowTable(points: SnowTablePoint[]): SnowTableRow[] {
  const m = new Map<string, SnowTablePoint[]>();
  for (const p of points) if (p.okres) m.set(p.okres, [...(m.get(p.okres) ?? []), p]);
  return [...m.entries()]
    .map(([okres, ps]) => ({
      okres,
      max: Math.max(...ps.map((p) => p.depth)),
      cells: SNOW_ELEVATION_BANDS.map((b) => {
        const d = ps
          .filter((p) => p.elevation != null && p.elevation >= b.min && p.elevation < b.max)
          .map((p) => p.depth);
        return d.length ? { max: Math.max(...d), n: d.length } : null;
      }),
    }))
    .sort((a, b) => b.max - a.max || a.okres.localeCompare(b.okres, "sk"));
}

/** Rozloženie riadkov do stĺpcov tak, aby sa zmestili všetky okresy a ostali čitateľné. */
export function snowTableLayout(
  rows: number,
  height: number,
  minSingleRow: number,
  maxRow: number,
): { columns: 1 | 2; perColumn: number; rowHeight: number } {
  const columns = rows * minSingleRow <= height ? 1 : 2;
  const perColumn = Math.max(1, Math.ceil(rows / columns));
  return { columns, perColumn, rowHeight: Math.min(maxRow, height / perColumn) };
}
