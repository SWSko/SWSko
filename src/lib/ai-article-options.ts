/** Voľby AI článku z okna v administrácii. Automatický článok používa predvolené. */
import { z } from "zod";
import { DISTRICT_CENTERS } from "@/lib/district-centers";
import { OKRES_REGION } from "@/lib/sk-regions";

export const MAX_ARTICLE_DAYS = 5;

/** Mestské okresy majú rovnaké počasie, v článku je za každé mesto jeden. */
const CITY: Record<string, string> = { "Bratislava I": "Bratislava", "Košice I": "Košice" };
export const ARTICLE_DISTRICTS = DISTRICT_CENTERS.map((d) => d.name).filter(
  (n) => n in CITY || !/^(Bratislava|Košice) [IV]+$/.test(n),
);
export const districtLabel = (name: string) => CITY[name] ?? name;

/** Okresy po známych oblastiach (Záhorie, Orava…), aby sa dal vybrať celý kraj naraz. */
export const DISTRICT_GROUPS = [...new Set(ARTICLE_DISTRICTS.map((n) => OKRES_REGION[n] ?? "Iné"))]
  .map((name) => ({
    name,
    districts: ARTICLE_DISTRICTS.filter((n) => (OKRES_REGION[n] ?? "Iné") === name),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "sk"));

export const ARTICLE_STYLES = [
  { id: "vyhliadka", label: "Vyhliadka", hint: "súvislý text ku každému dňu" },
  { id: "predpoved", label: "Predpoveď", hint: "Noc, Deň, Teplota, Vietor ako na Facebooku" },
] as const;
export const ARTICLE_LENGTHS = [
  { id: "strucny", label: "Stručný", sentences: "1 až 2 vety", tokens: 0.6 },
  { id: "bezny", label: "Bežný", sentences: "2 až 4 vety", tokens: 1 },
  { id: "podrobny", label: "Podrobný", sentences: "4 až 6 viet", tokens: 1.7 },
] as const;
export const ARTICLE_FOCUS = [
  { id: "zrazky", label: "Zrážky", prompt: "zrážky, ich časovanie a úhrny" },
  { id: "sneh", label: "Sneh", prompt: "sneženie, hranica sneženia a nový sneh" },
  { id: "poladovica", label: "Poľadovica", prompt: "mrznúce zrážky a poľadovica" },
  { id: "vietor", label: "Vietor", prompt: "vietor a jeho nárazy" },
  { id: "teploty", label: "Teploty", prompt: "teplotné zmeny, mráz alebo horúčavy" },
] as const;

const ids = <T extends string>(list: ReadonlyArray<{ id: T }>) =>
  z.enum(list.map((x) => x.id) as [T, ...T[]]);

export const articleOptionsSchema = z.object({
  days: z.number().int().min(1).max(MAX_ARTICLE_DAYS),
  /** časti pre päť oblastí Slovenska */
  regions: z.boolean(),
  districts: z
    .array(z.string().refine((n) => ARTICLE_DISTRICTS.includes(n), "Neznámy okres"))
    .max(ARTICLE_DISTRICTS.length)
    .transform((list) => [...new Set(list)]),
  style: ids(ARTICLE_STYLES),
  length: ids(ARTICLE_LENGTHS),
  focus: z.array(ids(ARTICLE_FOCUS)).max(ARTICLE_FOCUS.length),
  /** výškové mapy v článku */
  maps: z.boolean(),
  /** vlastný pokyn redaktora */
  note: z.string().trim().max(500),
});
export type ArticleOptions = z.output<typeof articleOptionsSchema>;

export const DEFAULT_ARTICLE_OPTIONS: ArticleOptions = {
  days: 3,
  regions: true,
  districts: [],
  style: "vyhliadka",
  length: "bezny",
  focus: [],
  maps: true,
  note: "",
};

/** Hrubý odhad ceny v dolároch (Astra: 10 $ / 50 $ za milión tokenov na vstupe / výstupe). */
export function estimateCost(o: ArticleOptions): number {
  const f = ARTICLE_LENGTHS.find((l) => l.id === o.length)!.tokens;
  const n = o.districts.length;
  const main = 600 + o.days * f * ((o.style === "predpoved" ? 260 : 170) + (o.regions ? 650 : 0));
  const districts = n * o.days * f * 70;
  const input = 5_000 + o.days * 2_500 + n * o.days * 230 + Math.ceil(n / 12) * 2_500;
  return (input * 10 + (main * 2 + districts * 1.4) * 50) / 1e6;
}
