/** Blesková bilancia Slovenska z denných súčtov zaznamenaných výbojov. */
export type LightningDayRow = { day: string; okres: string; strikes: number };

export type LightningOkres = {
  okres: string;
  today: number;
  yesterday: number;
  d7: number;
  d30: number;
  year: number;
};
export type LightningPeriod = Exclude<keyof LightningOkres, "okres">;

export type LightningBalance = {
  today: number;
  yesterday: number;
  d7: number;
  d30: number;
  year: number;
  /** prvý deň, od ktorého sa súčty vedú (v tomto roku) */
  firstDay: string | null;
  /** najsilnejší deň roka */
  bestDay: { day: string; strikes: number } | null;
  /** posledných 30 dní vrátane dní bez bleskov */
  days: { day: string; strikes: number }[];
  okresy: LightningOkres[];
};

export const LIGHTNING_PERIOD_LABEL: Record<LightningPeriod, string> = {
  today: "Dnes",
  yesterday: "Včera",
  d7: "7 dní",
  d30: "30 dní",
  year: "Tento rok",
};

const shift = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** `today` je dnešný dátum v Bratislave (RRRR-MM-DD); riadky sú len slovenské okresy. */
export function buildLightningBalance(rows: LightningDayRow[], today: string): LightningBalance {
  const yesterday = shift(today, -1);
  const from7 = shift(today, -6);
  const from30 = shift(today, -29);
  const byDay = new Map<string, number>();
  const byOkres = new Map<string, LightningOkres>();
  const total = { today: 0, yesterday: 0, d7: 0, d30: 0, year: 0 };
  let firstDay: string | null = null;

  for (const row of rows) {
    if (row.strikes <= 0 || row.day > today || row.day.slice(0, 4) !== today.slice(0, 4)) continue;
    if (!firstDay || row.day < firstDay) firstDay = row.day;
    byDay.set(row.day, (byDay.get(row.day) ?? 0) + row.strikes);
    let o = byOkres.get(row.okres);
    if (!o) {
      o = { okres: row.okres, today: 0, yesterday: 0, d7: 0, d30: 0, year: 0 };
      byOkres.set(row.okres, o);
    }
    for (const target of [o, total]) {
      target.year += row.strikes;
      if (row.day === today) target.today += row.strikes;
      if (row.day === yesterday) target.yesterday += row.strikes;
      if (row.day >= from7) target.d7 += row.strikes;
      if (row.day >= from30) target.d30 += row.strikes;
    }
  }

  let bestDay: LightningBalance["bestDay"] = null;
  for (const [day, strikes] of byDay)
    if (!bestDay || strikes > bestDay.strikes) bestDay = { day, strikes };

  const days = Array.from({ length: 30 }, (_, i) => {
    const day = shift(from30, i);
    return { day, strikes: byDay.get(day) ?? 0 };
  });

  return {
    ...total,
    firstDay,
    bestDay,
    days,
    okresy: [...byOkres.values()].sort(
      (a, b) => b.year - a.year || a.okres.localeCompare(b.okres, "sk"),
    ),
  };
}
