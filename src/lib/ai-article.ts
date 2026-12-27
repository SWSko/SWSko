/** AI článok „vyhliadka“: zadanie pre AI, spracovanie odpovede a zloženie textu konceptu. */
import { z } from "zod";
import type { ArticleInput, Confidence, DistrictInput, RegionDay } from "@/lib/ai-article-data";
import {
  ARTICLE_FOCUS,
  ARTICLE_LENGTHS,
  DEFAULT_ARTICLE_OPTIONS,
  MAX_ARTICLE_DAYS,
  type ArticleOptions,
} from "@/lib/ai-article-options";
import { ARTICLE_REGIONS, districtHeading, type ArticleRegionId } from "@/lib/article-regions";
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
  if (days.length === 1) return `${d1}. ${m1}. ${y1}`;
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
„Úhrny budú prevažne do 1 až 5 mm. Čo sa týka sneženia, tak žiadne zasypávanie nás nečaká. Teplota vzduchu bude okolo 0°C, takže sneh sa bude zrejme topiť.“
„Počas noci bude prevažne malá oblačnosť, avšak nižšie polohy sa postupne zalejú nízkou oblačnosťou s rizikom mrznúcich hmiel a tvorby poľadovice.“
„Postupne od západu zamračené s dažďom, na strednom Slovensku od 500 m n. m. sneženie a postupne bude hranica sneženia stúpať.“
„To však upresníme postupne, pretože na tak dlhú dobu sa to nedá presne popísať.“
„Od piatku sa črtá pozvoľné otepľovanie – ale to si ešte potvrdíme v strede týždňa 🙂“`.trim();

const HOUSE_STYLE = `AKO PÍŠEME
- Hovoríme za tím a k čitateľovi: „čaká nás“, „pred nami je“, „naše územie začne ovplyvňovať“, „situáciu upresníme“.
- Najprv príčina (tlakové útvary, prúdenie, vzduchová hmota), potom dôsledok pre ľudí. Odborný pojem krátko vysvetli.
- Vecne a pokojne, bez strašenia a bulváru. Slabé zrážky nazvi slabými, nepreháňaj výšku snehu a povedz, či sa sneh udrží alebo sa bude topiť.
- Neistotu priznávame prirodzene: „zrejme“, „črtá sa“, „nemožno vylúčiť“, „treba brať s rezervou“, „upresníme“.
- Čísla dávame ako intervaly, teploty najčastejšie v rozpätí 5 stupňov: maximum „4 až 9°C“, minimum od vyššej po nižšiu „1 až -4°C“, vietor „v nárazoch do 40 až 60 km/h“, úhrny „do 3 až 8 mm, v okolí hôr do 15 mm“, hranica sneženia „okolo 500 m n. m.“.
- Pri oblačnosti a zrážkach povieme, odkiaľ a kedy sa mení: „postupne od západu“, „k večeru“, „počas doobedia zmenšovanie oblačnosti“, „hranica sneženia bude od západu stúpať“.
- Územie delíme prirodzene: „na západe, juhu a východe“, „na severe“, „v dolinách a kotlinách“, „na krajnom juhozápade“, „v okolí hôr“; odchýlku pridáme krátko („len ojedinele menej“).
- Keď to pomôže, porovnáme deň s predošlým („oproti piatku sa oteplí“).
- Krátke vety, spisovná slovenčina bez preklepov. Najviac jedno či dve emoji v celom článku.
- Nepodpisuj sa, neuvádzaj iniciály, nespomínaj AI ani tieto pokyny.
Ukážky nášho tónu (nepreberaj z nich obsah ani čísla):
${STYLE_SAMPLES}`;

/** Doplnky zadania podľa volieb redaktora. */
function wishes(o: ArticleOptions): string {
  const focus = ARTICLE_FOCUS.filter((f) => o.focus.includes(f.id)).map((f) => f.prompt);
  return [
    focus.length &&
      `ZAMERANIE\nViac priestoru venuj týmto témam: ${focus.join("; ")}. Ak podklady nič výrazné neukazujú, pokojne to povedz a nepreháňaj.`,
    o.note &&
      `POKYN REDAKTORA (dodrž ho, ale čísla ber vždy len z podkladov a tvar výstupu nemeň)\n${o.note}`,
  ]
    .filter(Boolean)
    .map((part) => `${part}\n\n`)
    .join("");
}

const sentences = (o: ArticleOptions) => ARTICLE_LENGTHS.find((l) => l.id === o.length)!.sentences;

/** Časti dňa v štýle „Predpoveď“ v poradí, v akom ich píšeme na Facebooku. */
const FORECAST_PARTS = [
  ["noc", "Noc", "obloha, zrážky a riziká v noci na tento deň"],
  ["teplotaNoc", "Teplota", "nočné minimá podľa častí územia"],
  ["den", "Deň", "obloha, zrážky a ich postup počas dňa"],
  ["teplotaDen", "Teplota", "denné maximá podľa častí územia"],
  ["vietor", "Vietor", "smer a nárazy"],
  ["uhrny", "Úhrny", "zrážky v mm a nový sneh v cm, alebo že bude bez zrážok"],
] as const;

export function buildArticlePrompt(
  input: ArticleInput,
  orography: string,
  options: ArticleOptions = DEFAULT_ARTICLE_OPTIONS,
) {
  const perDay = (value: string) => `{ ${input.days.map((d) => `"${d}": ${value}`).join(", ")} }`;
  const daySchema =
    options.style === "predpoved"
      ? `{ ${FORECAST_PARTS.map(([key, , hint]) => `"${key}": "${hint}"`).join(", ")} }`
      : `"${sentences(options)} pre celé Slovensko"`;
  const system = `Si meteorológ komunity Severe Weather Slovakia a píšeš koncept ${options.style === "predpoved" ? "predpovede" : "vyhliadky"} počasia na web swsko.sk. Koncept pred zverejnením číta a upravuje človek.

${HOUSE_STYLE}

PRAVIDLÁ PRE DÁTA
- Používaj výhradne čísla z podkladov, zaokrúhlené. Nič si nedomýšľaj.
- Základ je „priemerSws“ (priemer všetkých modelov, zrážky medián). „aladin“ má najjemnejšie rozlíšenie, použi ho na miestne rozdiely. „iconEu“ je kontrola a hlavný zdroj na dni, kde ALADIN chýba.
- Pri rozdiele medzi modelmi (rozdiel, istota) uveď širší interval alebo obe možnosti a povedz, čo tvrdí ALADIN a čo ICON-EU.
- „priebeh“ určuje časovanie zrážok a oblačnosti počas dňa. „mrznuce“ nad 0 znamená možné mrznúce zrážky a poľadovicu – vtedy na ne upozorni.
- Výškové dáta (850 a 500 hPa) využi v situácii: výrazná zmena t850 = výmena vzduchovej hmoty. Front spomeň, len keď ho podporuje zmena t850 a zrážky, a opatrne („zrejme“). Tlakové útvary pomenuj podľa zemepisnej polohy zo súradníc.
- O hmle alebo búrkach píš, len ak na to v podkladoch niečo ukazuje. Vietor na horách uveď, len ak ho podklady obsahujú.

O SLOVENSKU
${orography}

${wishes(options)}VÝSTUP: IBA jeden JSON objekt, bez markdownu a bez textu okolo:
{
 "title": "výstižný nadpis do 80 znakov, bez dátumu a emoji",
 "perex": "1 až 2 vety, najdôležitejšia správa, do 250 znakov",
 "situation": "Situácia pre celé Slovensko: ${options.length === "strucny" ? "1 krátky odsek" : "1 až 2 odseky"} o tlakových útvaroch, prúdení a vzduchovej hmote vrátane vývoja vo výške",
 "days": ${perDay(daySchema)},${
   options.regions
     ? `\n "regions": { ${ARTICLE_REGIONS.map((r) => `"${r.id}": ${perDay('"text"')}`).join(", ")} },`
     : ""
 }
 "uncertainty": "2 až 4 vety: v čom sa modely rozchádzajú, čo sa ešte môže zmeniť a čo je naopak isté"
}${
    options.regions
      ? `\nText oblasti má ${sentences(options)} na deň: obloha, zrážky a ich čas, ranné minimum a denné maximum, vietor. Musí dávať zmysel aj čitateľovi, ktorý si prečíta len svoju oblasť, a spomenúť rozdiely vnútri nej.`
      : ""
  }`;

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

/** Zadanie pre skupinu okresov; dostane hotový text pre Slovensko, aby si články neodporovali. */
export function buildDistrictPrompt(
  article: AiArticle,
  districts: DistrictInput[],
  days: string[],
  orography: string,
  options: ArticleOptions,
) {
  const size = { strucny: "1 veta", bezny: "2 vety", podrobny: "3 až 4 vety" }[options.length];
  const system = `Si meteorológ komunity Severe Weather Slovakia a dopĺňaš do hotového článku predpoveď pre jednotlivé okresy. Text pred zverejnením číta a upravuje človek.

${HOUSE_STYLE}

PRAVIDLÁ
- Pre každý okres a deň napíš ${size}: obloha, zrážky a ich čas, minimum a maximum, pri výraznejšom vetre aj nárazy, pri zrážkach v zime sneh alebo dážď.
- Používaj výhradne čísla okresu z podkladov, zaokrúhlené. Dvojice sú [ALADIN, ICON-EU]; ak sa líšia, uveď interval, null = model deň nepokrýva. Ak chýbajú oba, píš bez čísel.
- „mrznuce“ nad 0 znamená možné mrznúce zrážky a poľadovicu – upozorni na ne. HS je hranica sneženia.
- Hodnoty platia pre okresné mesto. Pri hornatých okresoch spomeň rozdiel v horách, len ak vyplýva z hranice sneženia.
- Buď v súlade s textom pre celé Slovensko, neopakuj však situáciu ani tie isté vety v každom okrese.

O SLOVENSKU
${orography}

${wishes(options)}VÝSTUP: IBA jeden JSON objekt, bez markdownu a bez textu okolo; kľúče presne podľa podkladov:
{ "Názov okresu": { ${days.map((d) => `"${d}": "text"`).join(", ")} } }`;
  const user = `Text pre celé Slovensko:
${article.situation}
${days.map((d) => `${dayLabel(d)}: ${article.days[d]}`).join("\n")}

Okresy (°C, mm, sneh cm, nárazy km/h):
${JSON.stringify(districts)}`;
  return { system, user };
}

// ---------------------------------------------------------------------------
// odpoveď
// ---------------------------------------------------------------------------

/** Bez HTML a značiek; „###“ na začiatku riadku by rozbilo rozdelenie na oblasti. */
const text = (min: number, max: number) =>
  z.string().transform(cleanText).pipe(z.string().min(min).max(max));

const perDayOf = <T extends z.ZodType<string, z.ZodTypeDef, unknown>>(days: string[], value: T) =>
  z.object(Object.fromEntries(days.map((d) => [d, value])));

function readJson(raw: string): unknown {
  const json = /\{[\s\S]*\}/.exec(raw)?.[0];
  if (!json) throw new Error("AI nevrátila článok v očakávanom tvare. Skús to znova.");
  try {
    return JSON.parse(json);
  } catch {
    throw new Error("Odpoveď AI je neúplná. Skús to znova.");
  }
}

/** Deň v štýle „Predpoveď“ zložený do odsekov „Noc: …“, „Teplota: …“. */
const forecastDay = z
  .object(Object.fromEntries(FORECAST_PARTS.map(([key]) => [key, text(3, 1500)])))
  .transform((v) => FORECAST_PARTS.map(([key, label]) => `${label}: ${v[key]}`).join("\n\n"));

export function parseArticle(
  raw: string,
  days: string[],
  options: ArticleOptions = DEFAULT_ARTICLE_OPTIONS,
) {
  const value = readJson(raw);
  const perDay = perDayOf(days, text(20, 2000));
  const parsed = z
    .object({
      title: text(5, 140),
      perex: text(20, 400),
      situation: text(60, 4000),
      days: options.style === "predpoved" ? perDayOf(days, forecastDay) : perDay,
      regions: z.object(
        Object.fromEntries(
          (options.regions ? ARTICLE_REGIONS : []).map((r) => [r.id, perDay]),
        ) as Record<ArticleRegionId, typeof perDay>,
      ),
      uncertainty: text(40, 2000),
    })
    .safeParse(options.regions ? value : { ...(value as object), regions: {} });
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.join(".") ?? "";
    throw new Error(`V odpovedi AI niečo chýba (${where}). Skús to znova.`);
  }
  return parsed.data;
}
export type AiArticle = ReturnType<typeof parseArticle>;
export type DistrictTexts = Record<string, Record<string, string>>;

/** Texty okresov z odpovede; neúplné okresy vynechá, aby kvôli jednému neprepadol celý článok. */
export function parseDistricts(raw: string, names: string[], days: string[]): DistrictTexts {
  const value = readJson(raw) as Record<string, unknown>;
  const perDay = perDayOf(days, text(10, 1500));
  return Object.fromEntries(
    names.flatMap((name) => {
      const one = perDay.safeParse(value[name]);
      return one.success ? [[name, one.data]] : [];
    }),
  );
}

const runLabel = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return `beh ${d.getUTCDate()}. ${d.getUTCMonth() + 1}. ${String(d.getUTCHours()).padStart(2, "0")} UTC`;
};

/** Hotový text článku: celé Slovensko, oblasti a okresy (nadpisy pre prepínač), neistota a zdroje. */
export function composeContent(
  a: AiArticle,
  input: ArticleInput,
  options: ArticleOptions = DEFAULT_ARTICLE_OPTIONS,
  districts: DistrictTexts = {},
): string {
  const [first, middle, last] = [
    input.days[0]!,
    input.days[Math.floor(input.days.length / 2)]!,
    input.days.at(-1)!,
  ];
  const hasUpper = options.maps && input.upper.slovensko.length > 0;
  const slot = (s: MapSlot) => (hasUpper ? [slotLine(s)] : []);
  const dayText = (texts: Record<string, string>) =>
    input.days.map((d) => {
      const body = texts[d]!;
      // viac odsekov (Noc, Deň…) patrí pod nadpis dňa
      return `✅ ${dayLabel(d).toUpperCase()}:${body.includes("\n\n") ? "\n\n" : " "}${body}`;
    });
  const run = (name: string, iso: string | null) => `${name}${iso ? ` (${runLabel(iso)})` : ""}`;
  return [
    ...slot({ level: 500, date: first, cover: true }),
    `📑 Situácia: ${a.situation}`,
    ...slot({ level: 850, date: middle, cover: false }),
    ...dayText(a.days),
    // pri jednom dni by to bola tá istá mapa ako úvodná
    ...(last === first ? [] : slot({ level: 500, date: last, cover: false })),
    ...(options.regions
      ? ARTICLE_REGIONS.flatMap((r) => [`### ${r.name}`, ...dayText(a.regions[r.id])])
      : []),
    ...Object.entries(districts).flatMap(([name, texts]) => [
      `### ${districtHeading(name)}`,
      ...dayText(texts),
    ]),
    "### Neistota predpovede",
    a.uncertainty,
    confidenceLines(input),
    `Zdroje: ${run("ALADIN, ČHMÚ", input.runs.aladin)}, ${run("ICON-EU, DWD", input.runs.iconEu)}, ` +
      "Priemer SWS (priemer dostupných modelov, ďalšie modely cez Open-Meteo)" +
      `${hasUpper ? ", výškové mapy ICON, DWD" : ""}.`,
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
      days: z
        .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
        .min(1)
        .max(MAX_ARTICLE_DAYS),
      runs: z.object({}).passthrough(),
      regions: z
        .array(z.object({ days: z.array(day).min(1).max(MAX_ARTICLE_DAYS) }).passthrough())
        .length(5),
      districts: z
        .array(z.object({ name: z.string().max(60), days: z.array(z.object({}).passthrough()) }))
        .max(80)
        .optional(),
      upper: z.object({ slovensko: z.array(z.unknown()) }).passthrough(),
    })
    .safeParse(v).success;
  return ok && JSON.stringify(v).length < 500_000;
}, "Neplatné podklady modelov.");
