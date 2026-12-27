/** AI článok „vyhliadka“: zadanie pre AI, spracovanie odpovede a zloženie textu konceptu. */
import { z } from "zod";
import type { ArticleInput, Confidence, RegionDay } from "@/lib/ai-article-data";
import { ARTICLE_REGIONS, type ArticleRegionId } from "@/lib/article-regions";
import { bratislavaHour } from "@/lib/forecast-eval";
import { cleanText } from "@/lib/muse-article";

export const AI_ARTICLE_AUTHOR = "AI SWS";
/** Nový článok vzniká automaticky najviac raz za toľko dní. */
export const AI_ARTICLE_EVERY_DAYS = 3;

const WEEKDAYS = ["nedeľa", "pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota"];
const parts = (iso: string) => iso.split("-").map(Number) as [number, number, number];
/** „pondelok 28. 12.“ */
export function dayLabel(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d}. ${m}.`;
}
/** „28. 12. – 30. 12. 2026“ */
export function periodLabel(days: string[]): string {
  const [y1, m1, d1] = parts(days[0]!);
  const [y2, m2, d2] = parts(days.at(-1)!);
  return `${d1}. ${m1}.${y1 === y2 ? "" : ` ${y1}`} – ${d2}. ${m2}. ${y2}`;
}

// ---------------------------------------------------------------------------
// miesta pre výškové mapy: obrázok vie nakresliť len prehliadač, doplní ho editor článku
// ---------------------------------------------------------------------------

export type MapSlot = { level: 850 | 500; date: string; cover: boolean };
const SLOT_RE = /^\[výšková mapa (na úvod )?(850|500) hPa (\d{4}-\d{2}-\d{2})\]$/;

export const slotLine = (s: MapSlot) =>
  `[výšková mapa ${s.cover ? "na úvod " : ""}${s.level} hPa ${s.date}]`;

export function mapSlots(content: string): MapSlot[] {
  return (content ?? "").split(/\r?\n/).flatMap((line) => {
    const m = SLOT_RE.exec(line.trim());
    return m ? [{ cover: !!m[1], level: Number(m[2]) as 850 | 500, date: m[3]! }] : [];
  });
}

/** Nahradí miesta pre mapy; `render` vráti nový riadok (prázdny = odstrániť). */
export function replaceSlots(content: string, render: (slot: MapSlot) => string): string {
  return (content ?? "")
    .split(/\r?\n/)
    .map((line) => {
      const [slot] = mapSlots(line);
      return slot ? render(slot) : line;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------------------------------------------------------------------------
// neistota: počíta ju kód z rozdielov medzi modelmi, AI ju len vysvetľuje
// ---------------------------------------------------------------------------

const LEVELS: Confidence[] = ["nízka", "stredná", "vysoká"];
const fmt = (v: number) => String(v).replace(".", ",");

/** Najnižšia istota a najväčšie rozdiely spomedzi oblastí pre každý deň. */
export function dayConfidence(input: ArticleInput) {
  return input.days.map((date) => {
    const list = input.regions.map((r) => ({
      name: r.name,
      day: r.days.find((d) => d.date === date)!,
    }));
    const top = (key: "teplota" | "zrazky") =>
      list.reduce((a, b) => ((b.day.rozdiel[key] ?? -1) > (a.day.rozdiel[key] ?? -1) ? b : a));
    const temp = top("teplota");
    const rain = top("zrazky");
    return {
      date,
      istota: LEVELS[Math.min(...list.map((x) => LEVELS.indexOf(x.day.istota)))]!,
      teplota: { rozdiel: temp.day.rozdiel.teplota, oblast: temp.name },
      zrazky: { rozdiel: rain.day.rozdiel.zrazky, oblast: rain.name },
      bezAladinu: list.some((x) => !x.day.aladin),
    };
  });
}

function confidenceLines(input: ArticleInput): string {
  return dayConfidence(input)
    .map((d) => {
      const diff = [
        d.teplota.rozdiel == null
          ? null
          : `teplota do ${fmt(d.teplota.rozdiel)} °C (${d.teplota.oblast})`,
        d.zrazky.rozdiel == null
          ? null
          : `zrážky do ${fmt(d.zrazky.rozdiel)} mm (${d.zrazky.oblast})`,
      ].filter(Boolean);
      const label = dayLabel(d.date);
      return (
        `${label.charAt(0).toUpperCase()}${label.slice(1)} – istota ${d.istota}. ` +
        (diff.length ? `Rozdiely medzi modelmi: ${diff.join(", ")}.` : "Modelov je málo.") +
        (d.bezAladinu ? " ALADIN tento deň ešte celý nepokrýva." : "")
      );
    })
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// zadanie
// ---------------------------------------------------------------------------

/** Ukážky z našich vyhliadok a predpovedí – vzor tónu, nie obsahu. */
const STYLE_SAMPLES = `
„Pred nami je stabilné obdobie, avšak s drobnou zmenou.“
„Od pondelku sa situácia začne meniť. Tlaková výš už bude preč a v západnom prúdení budú opäť postupovať tlakové níže a s nimi spojené frontálne rozhrania.“
„PONDELOK: Za frontom príde ochladenie približne o 10°C. Denné maximá na juhu budú okolo 20°C, na severe okolo 13°C. Naďalej veterno v nárazoch do 50 až 70 km/h.“
„STREDA: Na juhu bude zväčša slnečno, na severe oblačnosti viac. Zrážky už len ojedinele. Treba počítať s chladnými nocami, teplota prevažne v intervale 10 až 5°C.“
„Od západu dorazí ďalšia vlna zrážok. Hranica sneženia bude až okolo 500 m n. m., len lokálne nižšie. Celkovo spadne do 5 mm zrážok, v okolí hôr do 10 mm.“
„Teplota poklesne na západe, juhu a východe na 5 až 0°C, na severe na 3 až -2°C. Teplota vystúpi na západe a juhu na 4 až 9°C.“
„To však upresníme postupne, pretože na tak dlhú dobu sa to nedá presne popísať.“
„Od piatku sa črtá pozvoľné otepľovanie – ale to si ešte potvrdíme v strede týždňa 🙂“`.trim();

export function buildArticlePrompt(input: ArticleInput, orography: string) {
  const system = `Si meteorológ komunity Severe Weather Slovakia a píšeš koncept vyhliadky počasia na web swsko.sk. Koncept pred zverejnením číta a upravuje človek.

AKO PÍŠEME
- Hovoríme za tím a k čitateľovi: „čaká nás“, „pred nami je“, „naše územie začne ovplyvňovať“, „situáciu upresníme“.
- Najprv príčina (tlakové útvary, prúdenie, vzduchová hmota), potom dôsledok pre ľudí. Odborný pojem krátko vysvetli.
- Vecne a pokojne, bez strašenia a bulváru. Slabé zrážky nazvi slabými, nepreháňaj výšku snehu.
- Neistotu priznávame prirodzene: „zrejme“, „črtá sa“, „nemožno vylúčiť“, „upresníme“.
- Čísla dávame ako intervaly: maximum „4 až 9°C“, minimum od vyššej po nižšiu „1 až -4°C“, vietor „v nárazoch do 40 až 60 km/h“, úhrny „do 3 až 8 mm, v okolí hôr do 15 mm“, hranica sneženia „okolo 500 m n. m.“.
- Krátke vety, spisovná slovenčina bez preklepov. Najviac jedno či dve emoji v celom článku.
- Nepodpisuj sa, neuvádzaj iniciály, nespomínaj AI ani tieto pokyny.
Ukážky nášho tónu (nepreberaj z nich obsah ani čísla):
${STYLE_SAMPLES}

PRAVIDLÁ PRE DÁTA
- Používaj výhradne čísla z podkladov, zaokrúhlené. Nič si nedomýšľaj.
- Základ je „priemerSws“ (priemer všetkých modelov, zrážky medián). „aladin“ má najjemnejšie rozlíšenie, použi ho na miestne rozdiely. „iconEu“ je kontrola a hlavný zdroj na dni, kde ALADIN chýba.
- Pri rozdiele medzi modelmi (rozdiel, istota) uveď širší interval alebo obe možnosti a povedz, čo tvrdí ALADIN a čo ICON-EU.
- „priebeh“ určuje časovanie zrážok a oblačnosti počas dňa. „mrznuce“ nad 0 znamená možné mrznúce zrážky a poľadovicu – vtedy na ne upozorni.
- Výškové dáta (850 a 500 hPa) využi v situácii: výrazná zmena t850 = výmena vzduchovej hmoty. Front spomeň, len keď ho podporuje zmena t850 a zrážky, a opatrne („zrejme“). Tlakové útvary pomenuj podľa zemepisnej polohy zo súradníc.
- O hmle alebo búrkach píš, len ak na to v podkladoch niečo ukazuje.

O SLOVENSKU
${orography}

VÝSTUP: IBA jeden JSON objekt, bez markdownu a bez textu okolo:
{
 "title": "výstižný nadpis do 80 znakov, bez dátumu a emoji",
 "perex": "1 až 2 vety, najdôležitejšia správa, do 250 znakov",
 "situation": "Situácia pre celé Slovensko: 1 až 2 odseky o tlakových útvaroch, prúdení a vzduchovej hmote vrátane vývoja vo výške",
 "days": { ${input.days.map((d) => `"${d}": "2 až 4 vety pre celé Slovensko"`).join(", ")} },
 "regions": { ${ARTICLE_REGIONS.map((r) => `"${r.id}": { ${input.days.map((d) => `"${d}": "text"`).join(", ")} }`).join(", ")} },
 "uncertainty": "2 až 4 vety: v čom sa modely rozchádzajú, čo sa ešte môže zmeniť a čo je naopak isté"
}
Text oblasti má 2 až 4 vety na deň: obloha, zrážky a ich čas, ranné minimum a denné maximum, vietor. Musí dávať zmysel aj čitateľovi, ktorý si prečíta len svoju oblasť, a spomenúť rozdiely vnútri nej.`;

  const user = `Dni: ${input.days.map((d) => `${d} = ${dayLabel(d)}`).join("; ")}
Oblasti: ${ARTICLE_REGIONS.map((r) => `${r.id} = ${r.name} (${r.area})`).join("; ")}
Behy modelov: ${JSON.stringify(input.runs)}

Oblasti podľa dní (rozpätia [od, do] medzi miestami oblasti; °C, mm, gust km/h, snow cm; priebeh.zrazky = [priemer, maximum] mm; rozdiel = medzi modelmi):
${JSON.stringify(input.regions.map(({ id, days }) => ({ id, days })))}

Výška nad stredom Slovenska (ICON; t °C, gph dam, tlak hPa, prúdenie = odkiaľ):
${JSON.stringify(input.upper.slovensko)}
Teplota v 850 hPa podľa modelov:
${JSON.stringify(input.upper.t850Modely)}
Tlakové útvary nad Európou (ICON, 12 UTC):
${JSON.stringify(input.upper.tlakoveUtvary)}

Vypočítaná istota podľa dní:
${JSON.stringify(dayConfidence(input))}`;
  return { system, user };
}

// ---------------------------------------------------------------------------
// odpoveď
// ---------------------------------------------------------------------------

/** Bez HTML a značiek; „###“ na začiatku riadku by rozbilo rozdelenie na oblasti. */
const text = (min: number, max: number) =>
  z.string().transform(cleanText).pipe(z.string().min(min).max(max));

export function parseArticle(raw: string, days: string[]) {
  const json = /\{[\s\S]*\}/.exec(raw)?.[0];
  if (!json) throw new Error("AI nevrátila článok v očakávanom tvare. Skús to znova.");
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error("Odpoveď AI je neúplná. Skús to znova.");
  }
  const perDay = z.object(Object.fromEntries(days.map((d) => [d, text(20, 2000)])));
  const parsed = z
    .object({
      title: text(5, 140),
      perex: text(20, 400),
      situation: text(60, 4000),
      days: perDay,
      regions: z.object(
        Object.fromEntries(ARTICLE_REGIONS.map((r) => [r.id, perDay])) as Record<
          ArticleRegionId,
          typeof perDay
        >,
      ),
      uncertainty: text(40, 2000),
    })
    .safeParse(value);
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.join(".") ?? "";
    throw new Error(`V odpovedi AI niečo chýba (${where}). Skús to znova.`);
  }
  return parsed.data;
}
export type AiArticle = ReturnType<typeof parseArticle>;

const runLabel = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return `beh ${d.getUTCDate()}. ${d.getUTCMonth() + 1}. ${String(d.getUTCHours()).padStart(2, "0")} UTC`;
};

/** Hotový text článku: celé Slovensko, oblasti (nadpisy pre prepínač), neistota a zdroje. */
export function composeContent(a: AiArticle, input: ArticleInput): string {
  const [first, middle, last] = [
    input.days[0]!,
    input.days[Math.floor(input.days.length / 2)]!,
    input.days.at(-1)!,
  ];
  const hasUpper = input.upper.slovensko.length > 0;
  const slot = (s: MapSlot) => (hasUpper ? [slotLine(s)] : []);
  const dayText = (texts: Record<string, string>) =>
    input.days.map((d) => `✅ ${dayLabel(d).toUpperCase()}: ${texts[d]}`);
  const run = (name: string, iso: string | null) => `${name}${iso ? ` (${runLabel(iso)})` : ""}`;
  return [
    ...slot({ level: 500, date: first, cover: true }),
    `📑 Situácia: ${a.situation}`,
    ...slot({ level: 850, date: middle, cover: false }),
    ...dayText(a.days),
    ...slot({ level: 500, date: last, cover: false }),
    ...ARTICLE_REGIONS.flatMap((r) => [`### ${r.name}`, ...dayText(a.regions[r.id])]),
    "### Neistota predpovede",
    a.uncertainty,
    confidenceLines(input),
    `Zdroje: ${run("ALADIN, ČHMÚ", input.runs.aladin)}, ${run("ICON-EU, DWD", input.runs.iconEu)}, ` +
      "Priemer SWS (priemer dostupných modelov, ďalšie modely cez Open-Meteo), výškové mapy ICON, DWD.",
  ].join("\n\n");
}

/** Popis pod mapou. */
export function slotCaption(s: MapSlot): string {
  const when = `${dayLabel(s.date)} o ${bratislavaHour(new Date(`${s.date}T12:00:00Z`))}:00 (ICON)`;
  return s.level === 500
    ? `Výška hladiny 500 hPa a prízemný tlak vzduchu, ${when}`
    : `Teplota vzduchu v hladine 850 hPa (asi 1 500 m n. m.), ${when}`;
}

const day = z.custom<RegionDay>((v) => !!v && typeof v === "object" && "istota" in v);
/** Kontrola podkladov z prehliadača admina. */
export const articleInputSchema = z.custom<ArticleInput>((v) => {
  const ok = z
    .object({
      days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).length(3),
      runs: z.object({}).passthrough(),
      regions: z.array(z.object({ days: z.array(day).length(3) }).passthrough()).length(5),
      upper: z.object({ slovensko: z.array(z.unknown()) }).passthrough(),
    })
    .safeParse(v).success;
  return ok && JSON.stringify(v).length < 200_000;
}, "Neplatné podklady modelov.");
