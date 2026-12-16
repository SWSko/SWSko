import { Cloud, CloudLightning, Rainbow, Waves } from "lucide-react";
import type { KidsTopic } from "@/lib/kids-content";

/** Témy doplnené k pôvodným siedmim (bez fotografií – používajú farebnú ilustráciu s emoji). */
export const NEW_KIDS_TOPICS: KidsTopic[] = [
  {
    slug: "oblaky",
    title: "Oblaky",
    short: "Baránky, kopy a sivé periny",
    icon: Cloud,
    lead: "Z čoho sú oblaky, aké druhy poznáme a ako z nich vyčítať, aké bude počasie.",
    whatIsIt: [
      "Oblak je obrovská kopa malinkých vodných kvapôčok alebo kúskov ľadu, ktoré sa vznášajú vo vzduchu.",
      "Kvapôčky sú také ľahučké, že ich vzduch udrží hore – preto oblak nepadá.",
      "Podľa tvaru a výšky oblaky rozlišujeme: tenké perovité vysoko, nadýchané kopy, sivé vrstvy aj obrovské búrkové veže.",
    ],
    howItWorks: [
      {
        step: "Voda sa vyparí",
        text: "Slnko zohreje mláky, rieky a more. Voda sa mení na neviditeľnú paru.",
      },
      { step: "Para stúpa", text: "Teplý vzduch s parou sa dvíha vyššie a vyššie." },
      {
        step: "Ochladí sa",
        text: "Hore je chladno. Para sa zmení na drobné kvapôčky okolo zrniečok prachu.",
      },
      { step: "Je tu oblak", text: "Miliardy kvapôčok spolu vidíme ako biely alebo sivý oblak." },
    ],
    wow: "Jeden obyčajný nadýchaný oblak môže vážiť toľko ako 100 slonov! Váhu má rozloženú do veľkého priestoru, a preto sa vznáša.",
    outdoor: {
      yes: [
        "Pozoruj oblohu – keď kopovité oblaky rýchlo rastú do výšky, môže prísť búrka.",
        "Keď sa obloha zatiahne tmavými oblakmi, maj pri sebe bundu alebo dáždnik.",
        "Pýtaj sa dospelých na predpoveď, keď idete na výlet.",
      ],
      no: [
        "Nepozeraj sa medzi oblakmi priamo do slnka – poškodíš si oči.",
        "Nezostávaj vonku, keď sa veľký tmavý oblak blíži a začína hrmieť.",
      ],
    },
    indoor: {
      yes: [
        "Kresli oblaky, ktoré vidíš z okna, a skús uhádnuť ich druh.",
        "Veď si denník oblohy: každý deň nakresli oblaky a napíš, aké bolo počasie.",
      ],
      no: ["Neotváraj dokorán okná, keď sa blíži tmavý búrkový oblak."],
    },
    moreLink: { to: "/druzica", label: "Pozri oblaky z družice" },
    teacher: {
      goals: [
        "Dieťa vysvetlí, že oblak je z drobných kvapôčok vody alebo ľadu.",
        "Dieťa rozlíši aspoň tri druhy oblakov (perovité, kopovité, vrstvové).",
      ],
      discussion: [
        "Prečo oblak nespadne na zem, keď je z vody?",
        "Aké oblaky vidíme dnes z okna triedy? Aké počasie nám prinesú?",
        "Na čo sa podobajú oblaky, ktoré sme dnes videli?",
      ],
      experiment:
        "Oblak v pohári: do pohára nalejte trochu teplej vody, prikryte ho tanierikom s kockami ľadu a vložte zápalku (dospelý ju zapáli a hneď zahasí). Para sa zrazí na dyme a v pohári vznikne malý oblak.",
    },
  },
  {
    slug: "blesk",
    title: "Blesk a hrom",
    short: "Najväčšia iskra na svete",
    icon: CloudLightning,
    lead: "Čo je blesk, prečo hrmí a ako zistíš, ako ďaleko je búrka.",
    whatIsIt: [
      "Blesk je obrovská elektrická iskra, ktorá preskočí v búrkovom oblaku, medzi oblakmi alebo z oblaku do zeme.",
      "Je veľmi horúci – vzduch okolo neho sa zohreje tak rýchlo, že sa prudko roztiahne a buchne.",
      "To buchnutie počujeme ako hrom. Blízko blesku hrom práska, z diaľky len dlho hučí.",
    ],
    howItWorks: [
      { step: "Ľad sa šúcha", text: "V búrkovom oblaku do seba narážajú kúsky ľadu a krúpky." },
      {
        step: "Elektrina sa zbiera",
        text: "Hore sa zbiera jeden druh náboja, dole druhý – ako na nabitom balóne.",
      },
      { step: "Iskra preskočí", text: "Keď je náboja priveľa, preskočí obrovská iskra – blesk." },
      { step: "Buchne hrom", text: "Rozpálený vzduch sa prudko roztiahne a my počujeme hrom." },
    ],
    wow: "Na celom svete udrie každú sekundu asi 40 až 50 bleskov. A blesk môže udrieť aj dvakrát na to isté miesto – do vysokých veží udiera aj mnohokrát za rok.",
    outdoor: {
      yes: [
        "Keď počuješ hrom, si dosť blízko, aby ťa zasiahol blesk – choď dnu.",
        "Počítaj sekundy od blesku po hrom. Ak je to menej ako 30, hneď sa schovaj.",
        "Do budovy alebo do auta choď hneď, nečakaj na dážď.",
        "Vonku počkaj aspoň pol hodiny po poslednom hrome.",
      ],
      no: [
        "Nestoj pod osamelým stromom ani pri stĺpe.",
        "Nebehaj s dáždnikom, palicou ani rybárskym prútom.",
        "Nezostávaj na vrchole kopca ani na otvorenom ihrisku.",
      ],
    },
    indoor: {
      yes: ["Zostaň ďalej od okien a dverí.", "Hraj sa radšej s hračkami bez kábla."],
      no: [
        "Nekúp sa a nesprchuj, kým búrka neprejde.",
        "Nedotýkaj sa nabíjačiek a spotrebičov zapojených do zásuvky.",
      ],
    },
    moreLink: { to: "/blesky", label: "Mapa bleskov naživo" },
    teacher: {
      goals: [
        "Dieťa vysvetlí, že blesk je elektrická iskra a hrom je zvuk rozpáleného vzduchu.",
        "Dieťa vie odhadnúť vzdialenosť búrky počítaním sekúnd.",
      ],
      discussion: [
        "Prečo blesk vidíme skôr, ako počujeme hrom?",
        "Kde by si sa schoval, keby ťa búrka zastihla na ihrisku?",
        "Prečo je nebezpečné stáť pod stromom?",
      ],
      experiment:
        "Malý blesk: nafúkaný balón niekoľkokrát pošúchajte o vlasy alebo vlnený sveter a priblížte k vodovodnému kohútiku v tmavej miestnosti. Uvidíte a začujete malú iskru – blesk v malom.",
    },
  },
  {
    slug: "duha",
    title: "Dúha",
    short: "Sedem farieb na oblohe",
    icon: Rainbow,
    lead: "Ako vzniká dúha, prečo má práve tieto farby a kedy ju môžeš uvidieť.",
    whatIsIt: [
      "Dúha je farebný oblúk na oblohe, ktorý vidíme, keď svieti slnko a zároveň prší.",
      "Slnečné svetlo sa nám zdá biele, ale v skutočnosti je zmesou mnohých farieb.",
      "Dažďové kvapky svetlo rozdelia na farby: červenú, oranžovú, žltú, zelenú, modrú, indigovú a fialovú.",
    ],
    howItWorks: [
      { step: "Slnko svieti", text: "Slnko máš za chrbtom a pred tebou ešte prší." },
      { step: "Svetlo vojde do kvapky", text: "Lúč svetla vnikne do dažďovej kvapky a ohne sa." },
      {
        step: "Odrazí sa",
        text: "Vo vnútri kvapky sa svetlo odrazí ako v zrkadle a vráti sa von.",
      },
      {
        step: "Rozdelí sa na farby",
        text: "Každá farba sa ohne trochu inak – a na oblohe vznikne farebný oblúk.",
      },
    ],
    wow: "Dúha je v skutočnosti celý kruh! Zo zeme vidíme len polovicu, ale z lietadla sa dá uvidieť celá okrúhla dúha. A niekedy je nad prvou dúhou aj druhá, slabšia, s farbami naopak.",
    outdoor: {
      yes: [
        "Dúhu hľadaj, keď máš slnko za sebou a pred tebou ešte prší – najčastejšie podvečer po búrke.",
        "Kým začneš hľadať dúhu, počkaj, kým búrka celkom odíde a prestane hrmieť.",
      ],
      no: [
        "Nikdy sa nepozeraj priamo do slnka – ani keď hľadáš dúhu.",
        "Nebež za dúhou cez cestu – dúha sa ti aj tak bude vzďaľovať.",
      ],
    },
    indoor: {
      yes: [
        "Vyrob si dúhu: postav pohár s vodou na slnečný parapet a pod neho daj papier.",
        "Nakresli dúhu a zapamätaj si poradie farieb.",
      ],
      no: ["Nesviet si baterkou ani laserom do očí, keď skúšaš pokusy so svetlom."],
    },
    teacher: {
      goals: [
        "Dieťa vysvetlí, že biele svetlo sa skladá z farieb a kvapky ho rozdelia.",
        "Dieťa vie, kedy a kde na oblohe môže dúhu uvidieť.",
      ],
      discussion: [
        "Prečo dúhu neuvidíme na poludnie, keď je slnko vysoko?",
        "Kde inde ste videli dúhu? (fontána, rozprašovač, CD)",
        "Prečo sa dúha nedá chytiť ani k nej dôjsť?",
      ],
      experiment:
        "Dúha z hadice alebo rozprašovača: postavte sa chrbtom k slnku a rozprašujte jemné kvapky vody pred seba. V kvapkách sa objaví malá dúha.",
    },
  },
  {
    slug: "povodne",
    title: "Povodne",
    short: "Keď sa rieka vyleje",
    icon: Waves,
    lead: "Prečo sa rieky a potoky vylievajú a ako sa pri povodni správať bezpečne.",
    whatIsIt: [
      "Povodeň je, keď sa v rieke alebo potoku nahromadí toľko vody, že sa vyleje z koryta.",
      "Voda potom zaplaví lúky, cesty, pivnice aj domy.",
      "Najčastejšie príde po veľmi silnom alebo dlhom daždi, alebo keď sa na jar rýchlo topí sneh.",
    ],
    howItWorks: [
      { step: "Veľa prší", text: "Dlho alebo veľmi silno prší, prípadne sa rýchlo topí sneh." },
      {
        step: "Zem je plná",
        text: "Pôda nasaje vodu ako špongia. Keď je plná, ďalšia voda už steká po povrchu.",
      },
      { step: "Potoky rastú", text: "Voda zo svahov steká do potokov a tie ju nesú do riek." },
      { step: "Rieka sa vyleje", text: "Koryto je plné a voda sa rozleje do okolia." },
    ],
    wow: "Už voda vysoká ako tvoje koleno, ktorá rýchlo tečie, ťa dokáže prevrhnúť. A len o trochu hlbšia voda dokáže odniesť aj auto!",
    outdoor: {
      yes: [
        "Drž sa ďalej od rozvodnených potokov a riek.",
        "Keď voda stúpa, choď s dospelými vyššie – na kopec alebo do vyššieho poschodia.",
        "Poslúchni hasičov, policajtov a záchranárov.",
      ],
      no: [
        "Nikdy nevchádzaj do tečúcej vody, ani keď vyzerá plytko.",
        "Nehraj sa pri rozvodnenom potoku ani na moste nad ním.",
        "Nechoď do zaplavenej pivnice ani podchodu.",
      ],
    },
    indoor: {
      yes: [
        "Pomôž dospelým odniesť dôležité veci na vyššie poschodie.",
        "Maj pripravenú baterku, teplé oblečenie a obľúbenú hračku.",
        "Ak vám povedia, že treba odísť, odíďte hneď.",
      ],
      no: [
        "Nedotýkaj sa elektrických zásuviek a spotrebičov, ak je na zemi voda.",
        "Nepi vodu z kohútika, kým dospelí nepovedia, že je čistá.",
      ],
    },
    moreLink: { to: "/zrazky", label: "Koľko napršalo" },
    teacher: {
      goals: [
        "Dieťa vysvetlí, prečo po silnom daždi stúpajú rieky.",
        "Dieťa vie, že do tečúcej vody sa nikdy nevstupuje, a pozná číslo 112.",
      ],
      discussion: [
        "Prečo je tečúca voda nebezpečnejšia, ako vyzerá?",
        "Ktoré miesta v našej obci by mohla voda zaplaviť?",
        "Čo by si si zbalil, keby ste museli rýchlo odísť z domu?",
      ],
      experiment:
        "Pôda ako špongia: do dvoch kvetináčov dajte suchú a už mokrú hlinu a polejte ich rovnakým množstvom vody. Z mokrej hliny voda hneď vyteká – tak vzniká povodeň po dlhom daždi.",
    },
  },
];

/** Emoji a farba každej témy (dlaždice, hlavička, ilustrácia). */
export const TOPIC_STYLE: Record<string, { emoji: string; color: string }> = {
  oblaky: { emoji: "☁️", color: "#5b8def" },
  dazd: { emoji: "🌧️", color: "#2f80ed" },
  burka: { emoji: "⛈️", color: "#7b4fd6" },
  blesk: { emoji: "⚡", color: "#e0a800" },
  krupy: { emoji: "🧊", color: "#13a8b8" },
  vietor: { emoji: "🌬️", color: "#14a37f" },
  "sneh-mraz": { emoji: "❄️", color: "#3aa0e0" },
  horucava: { emoji: "☀️", color: "#f2791c" },
  hmla: { emoji: "🌫️", color: "#7d8a99" },
  duha: { emoji: "🌈", color: "#e5487d" },
  povodne: { emoji: "🌊", color: "#1f6fb2" },
};

/** Obrázky (emoji) ku krokom „Ako to funguje“. */
export const STEP_EMOJI: Record<string, string[]> = {
  burka: ["☀️", "🎈", "☁️", "⚡"],
  dazd: ["💨", "☁️", "💧", "🌧️"],
  vietor: ["🌞", "⬆️", "↔️", "🌬️"],
  krupy: ["⬆️", "🥶", "🧊", "⬇️"],
  "sneh-mraz": ["🌡️", "💎", "❄️", "🌨️"],
  horucava: ["☀️", "🔥", "🏙️", "💦"],
  hmla: ["🌙", "🥶", "💧", "🌫️"],
  oblaky: ["💨", "⬆️", "🥶", "☁️"],
  blesk: ["🧊", "🔋", "⚡", "💥"],
  duha: ["☀️", "💧", "🪞", "🌈"],
  povodne: ["🌧️", "🧽", "🏞️", "🌊"],
};

/** Poradie tém od základov po zložitejšie javy. */
export const TOPIC_ORDER = [
  "oblaky",
  "dazd",
  "burka",
  "blesk",
  "krupy",
  "vietor",
  "sneh-mraz",
  "horucava",
  "hmla",
  "duha",
  "povodne",
];
