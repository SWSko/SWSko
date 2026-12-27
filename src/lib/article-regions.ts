import { okresToSlug } from "@/lib/okres-slug";

/** Oblasti Slovenska v článku a ich rozpoznanie v texte (nadpis „### Západ“ na samostatnom riadku). */
export const ARTICLE_REGIONS = [
  {
    id: "zapad",
    name: "Západ",
    area: "Bratislava, Záhorie a Podunajská nížina",
    stations: [11816, 11805, 11819, 11858],
    districts: ["Bratislava I", "Malacky", "Senica", "Trnava", "Dunajská Streda", "Nové Zámky"],
  },
  {
    id: "severozapad",
    name: "Severozápad",
    area: "Považie, Ponitrie, horná Nitra a Kysuce",
    stations: [11826, 11867, 11865],
    districts: ["Trenčín", "Považská Bystrica", "Žilina", "Čadca", "Prievidza", "Nitra"],
  },
  {
    id: "sever",
    name: "Sever",
    area: "Orava, Turiec, Liptov, Tatry a Poprad",
    stations: [11868, 11918, 11934, 11935],
    districts: ["Námestovo", "Dolný Kubín", "Martin", "Liptovský Mikuláš", "Poprad"],
  },
  {
    id: "stred-juh",
    name: "Stred a juh",
    area: "Pohronie, Horehronie, Tekov, Hont, Novohrad a Gemer",
    stations: [11880, 11898, 11927, 11938],
    districts: ["Banská Bystrica", "Zvolen", "Brezno", "Levice", "Lučenec", "Rimavská Sobota"],
  },
  {
    id: "vychod",
    name: "Východ",
    area: "Spiš, Šariš, Zemplín a Košická kotlina",
    stations: [11968, 11962, 11976, 11978, 11993],
    districts: ["Spišská Nová Ves", "Prešov", "Bardejov", "Humenné", "Michalovce", "Košice I"],
  },
] as const;

export type ArticleRegionId = (typeof ARTICLE_REGIONS)[number]["id"];

/** Nadpis časti okresu v texte článku. */
export const districtHeading = (name: string) => `Okres ${name}`;
/** Nadpis pre čitateľa; Bratislava a Košice sú v článku ako celé mestá. */
export const districtTitle = (name: string) =>
  ["Bratislava", "Košice"].includes(name) ? name : districtHeading(name);
const DISTRICT_RE = /^Okres (.+)$/;

export type ArticleSection = { heading: string | null; content: string };
export type RegionArticle = {
  /** časti pred oblasťami */
  before: ArticleSection[];
  regions: Array<{ id: ArticleRegionId; name: string; area: string; content: string }>;
  districts: Array<{ id: string; name: string; content: string }>;
  /** časti za oblasťami (napr. neistota) – patria ku každej oblasti */
  after: ArticleSection[];
};

/** Rozdelí text článku podľa nadpisov „### …“; null, ak v ňom nie sú aspoň dve oblasti ani okres. */
export function splitRegions(content: string): RegionArticle | null {
  const sections: ArticleSection[] = [{ heading: null, content: "" }];
  for (const line of (content ?? "").split(/\r?\n/)) {
    const m = /^###\s+(.+?)\s*$/.exec(line);
    if (m) sections.push({ heading: m[1]!, content: "" });
    else sections[sections.length - 1]!.content += `${line}\n`;
  }
  const out: RegionArticle = { before: [], regions: [], districts: [], after: [] };
  for (const raw of sections) {
    const s = { ...raw, content: raw.content.trim() };
    const region = ARTICLE_REGIONS.find((r) => r.name === s.heading);
    const district = DISTRICT_RE.exec(s.heading ?? "")?.[1];
    if (district)
      out.districts.push({
        id: `okres-${okresToSlug(district)}`,
        name: district,
        content: s.content,
      });
    else if (region && !out.regions.some((r) => r.id === region.id))
      out.regions.push({
        id: region.id,
        name: region.name,
        area: region.area,
        content: s.content,
      });
    else if (s.content || s.heading)
      (out.regions.length || out.districts.length ? out.after : out.before).push(s);
  }
  return out.regions.length >= 2 || out.districts.length ? out : null;
}
