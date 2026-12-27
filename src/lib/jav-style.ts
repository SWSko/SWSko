export const JAV_STYLE: Record<string, { color: string; emoji: string }> = {
  Búrka: { color: "#8b5cf6", emoji: "⛈️" },
  Krupobitie: { color: "#22d3ee", emoji: "🧊" },
  "Silný vietor": { color: "#14b8a6", emoji: "🌬️" },
  Mrholenie: { color: "#93c5fd", emoji: "🌦️" },
  Dážď: { color: "#60a5fa", emoji: "🌧️" },
  "Prívalový dážď": { color: "#3b82f6", emoji: "🌧️" },
  "Silný dážď": { color: "#f43f5e", emoji: "🌧️" },
  Záplava: { color: "#0ea5e9", emoji: "🌊" },
  Sneženie: { color: "#e2e8f0", emoji: "❄️" },
  Poľadovica: { color: "#7dd3fc", emoji: "🧊" },
  "Riziko poľadovice": { color: "#facc15", emoji: "⚠️" },
  "Mrznúci dážď": { color: "#38bdf8", emoji: "🌧️" },
  "Zmrznutý dážď": { color: "#a5b4fc", emoji: "🌨️" },
  "Tornádo / húľava": { color: "#ef4444", emoji: "🌪️" },
  Hmla: { color: "#94a3b8", emoji: "🌫️" },
  "Vysoké teploty": { color: "#f43f5e", emoji: "🌡️" },
  Mráz: { color: "#93c5fd", emoji: "🥶" },
  Iné: { color: "#f97316", emoji: "❗" },
};

export function styleForJav(typ: string): { color: string; emoji: string } {
  return JAV_STYLE[typ] ?? { color: "#f97316", emoji: "❗" };
}

/**
 * Zoradí javy v skupine hlásení podľa počtu (pri zhode vyhráva novšie hlásenie).
 * Prvý prvok je dominantný jav.
 */
export function javBreakdown(
  reports: { typ_javu: string; created_at: string }[],
): { typ: string; count: number; color: string; emoji: string }[] {
  const counts = new Map<string, { count: number; newest: number }>();
  for (const r of reports) {
    const t = new Date(r.created_at).getTime();
    const prev = counts.get(r.typ_javu);
    if (prev) {
      prev.count += 1;
      prev.newest = Math.max(prev.newest, t);
    } else {
      counts.set(r.typ_javu, { count: 1, newest: t });
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1].count - a[1].count || b[1].newest - a[1].newest)
    .map(([typ, v]) => ({ typ, count: v.count, ...styleForJav(typ) }));
}

/** Javy, ktoré dopĺňa iba systém automaticky — používateľ ich nevie zvoliť. */
export const AUTO_ONLY_JAV_TYPES = ["Vysoké teploty", "Riziko poľadovice"];

/** Javy vyradené z ponuky (staré hlásenia ich ešte môžu obsahovať). */
export const HIDDEN_JAV_TYPES: string[] = [];

export const JAV_TYPES = Object.keys(JAV_STYLE).filter(
  (t) => !AUTO_ONLY_JAV_TYPES.includes(t) && !HIDDEN_JAV_TYPES.includes(t),
);
