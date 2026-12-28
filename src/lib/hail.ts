import { z } from "zod";

/** Hlásenia krúp pre mapu v administrácii – spoločné pre server, stránku aj obrázok. */

export const HAIL_MAX_CM = 25;

export type HailReport = {
  id: string;
  place: string;
  okres: string | null;
  lat: number;
  lon: number;
  size_cm: number;
  observed_on: string | null;
  observed_time: string | null;
  author: string | null;
  /** dočasná adresa fotky; null = hlásenie bez fotky */
  photoUrl: string | null;
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null);

export const hailInputSchema = z.object({
  place: z.string().trim().min(2).max(120),
  okres: optionalText(120),
  lat: z.number().min(47).max(50.5),
  lon: z.number().min(16).max(23.5),
  size_cm: z.number().min(0.1).max(HAIL_MAX_CM),
  observed_on: z.string().date().nullish(),
  observed_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullish(),
  author: optionalText(80),
  photo: z.string().min(100).max(2_500_000).nullish(),
});
export type HailInput = z.input<typeof hailInputSchema>;

/** „3,5“ aj „3.5“ → 3.5; null, ak to nie je použiteľná veľkosť. */
export function parseHailSize(text: string): number | null {
  const s = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Math.round(Number(s) * 10) / 10;
  return n > 0 && n <= HAIL_MAX_CM ? n : null;
}

export const fmtHail = (cm: number) => `${String(cm).replace(".", ",")} cm`;

export const HAIL_CLASSES = [
  { max: 2, label: "do 2 cm", color: "#facc15", ink: "#1c1917" },
  { max: 4, label: "2 až 3,9 cm", color: "#fb923c", ink: "#1c1917" },
  { max: 6, label: "4 až 5,9 cm", color: "#dc2626", ink: "#ffffff" },
  { max: Infinity, label: "6 cm a viac", color: "#9333ea", ink: "#ffffff" },
] as const;

export const hailClass = (cm: number) => HAIL_CLASSES.find((c) => cm < c.max) ?? HAIL_CLASSES[3];

/** Najväčšie krúpy; pri rovnakej veľkosti má prednosť skôr zadané hlásenie. */
export function topHail(list: HailReport[], n = 3): HailReport[] {
  return [...list].sort((a, b) => b.size_cm - a.size_cm).slice(0, n);
}

const day = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
};

/** „15. 7. 2027 o 17:30“, len dátum, len čas, alebo prázdny text. */
export function hailWhen(r: Pick<HailReport, "observed_on" | "observed_time">): string {
  const time = r.observed_time;
  if (!r.observed_on) return time ? `o ${time}` : "";
  return `${day(r.observed_on)}${time ? ` o ${time}` : ""}`;
}

/** Obdobie, z ktorého hlásenia sú; prázdne, ak pri žiadnom nie je dátum. */
export function hailPeriod(list: HailReport[]): string {
  const days = list.flatMap((r) => (r.observed_on ? [r.observed_on] : [])).sort();
  const first = days[0];
  const last = days.at(-1);
  if (!first || !last) return "";
  return first === last ? day(first) : `${day(first)} – ${day(last)}`;
}

export function hailCount(n: number): string {
  return `${n} ${n === 1 ? "hlásenie" : n >= 2 && n <= 4 ? "hlásenia" : "hlásení"}`;
}

type Rect = { x: number; y: number; w: number; h: number };
export type CardInput = { x: number; y: number; w: number; h: number };

const overlap = (a: Rect, b: Rect, gap: number) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + gap) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + gap);

/**
 * Rozloží kartičky s fotkami okolo ich bodov tak, aby sa neprekrývali. Skoršie v zozname
 * majú prednosť (najväčšie krúpy). Vracia ľavý horný roh každej kartičky.
 */
export function layoutHailCards(cards: CardInput[], bounds: Rect): { x: number; y: number }[] {
  const dots = cards.map((c) => ({ x: c.x - 5, y: c.y - 5, w: 10, h: 10 }));
  const placed: Rect[] = [];
  return cards.map((c) => {
    let best: Rect | null = null;
    let bestCost = Infinity;
    search: for (let ring = 0; ring < 7; ring++) {
      const steps = ring === 0 ? 8 : 16;
      for (let i = 0; i < steps; i++) {
        // začína nad bodom a strieda strany
        const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
        const angle = -Math.PI / 2 + (turn * 2 * Math.PI) / steps;
        const x = c.x + Math.cos(angle) * (c.w / 2 + 9 + ring * c.w * 0.6) - c.w / 2;
        const y = c.y + Math.sin(angle) * (c.h / 2 + 9 + ring * c.h * 0.6) - c.h / 2;
        const r: Rect = {
          x: Math.min(Math.max(x, bounds.x), Math.max(bounds.x, bounds.x + bounds.w - c.w)),
          y: Math.min(Math.max(y, bounds.y), Math.max(bounds.y, bounds.y + bounds.h - c.h)),
          w: c.w,
          h: c.h,
        };
        let cost = 0;
        for (const p of placed) cost += overlap(r, p, 4) * 4;
        for (const d of dots) cost += overlap(r, d, 0);
        if (cost < bestCost) {
          best = r;
          bestCost = cost;
        }
        if (cost === 0) break search;
      }
    }
    placed.push(best!);
    return { x: best!.x, y: best!.y };
  });
}
