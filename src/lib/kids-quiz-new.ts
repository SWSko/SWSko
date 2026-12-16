import type { QuizQuestion } from "@/lib/kids-quiz";

type Q = Omit<QuizQuestion, "image" | "imageAlt">;

/** Otázky k témam Oblaky, Blesk a hrom, Dúha a Povodne. */
const RAW: Record<string, Q[]> = {
  oblaky: [
    {
      q: "Z čoho je oblak?",
      options: ["Z vaty", "Z drobných kvapôčok vody alebo ľadu", "Z dymu"],
      correct: 1,
      why: "Oblak tvoria miliardy drobných kvapôčok vody alebo kúskov ľadu.",
      tone: "info",
    },
    {
      q: "Prečo oblak nespadne na zem?",
      options: [
        "Lebo je prilepený k oblohe",
        "Lebo kvapôčky sú také ľahké, že ich vzduch udrží",
        "Lebo ho drží vietor za šnúrku",
      ],
      correct: 1,
      why: "Kvapôčky sú maličké a ľahučké, stúpajúci vzduch ich udrží vo výške.",
      tone: "info",
    },
    {
      q: "Čo sa stane s parou, keď vystúpi vysoko, kde je chladno?",
      options: ["Zmení sa na kvapôčky", "Zmizne navždy", "Zmení sa na piesok"],
      correct: 0,
      why: "V chlade sa para zrazí na drobné kvapôčky – a vznikne oblak.",
      tone: "info",
    },
    {
      q: "Ktoré oblaky môžu priniesť búrku?",
      options: ["Tenké biele perká", "Obrovské kopy, ktoré rastú do výšky", "Žiadne"],
      correct: 1,
      why: "Keď kopovité oblaky rýchlo rastú do výšky ako veža, môže z nich byť búrka.",
      tone: "danger",
    },
    {
      q: "Čo urobíš, keď sa obloha zatiahne tmavými oblakmi a ideš von?",
      options: [
        "Vezmem si bundu alebo dáždnik",
        "Obujem si sandále",
        "Nič, oblaky nič neznamenajú",
      ],
      correct: 0,
      why: "Tmavé oblaky často prinášajú dážď, je dobré byť pripravený.",
      tone: "safe",
    },
    {
      q: "Kam sa nikdy nepozeráš, keď pozoruješ oblaky?",
      options: ["Priamo do slnka", "Na kopce", "Na vtáky"],
      correct: 0,
      why: "Priamy pohľad do slnka poškodzuje oči.",
      tone: "danger",
    },
    {
      q: "Ako ťažký môže byť jeden nadýchaný oblak?",
      options: ["Ako pierko", "Ako jedno auto", "Ako stovka slonov"],
      correct: 2,
      why: "Aj obyčajný oblak môže vážiť ako 100 slonov – jeho váha je ale rozložená do obrovského priestoru.",
      tone: "info",
    },
    {
      q: "Odkiaľ sa berie voda v oblakoch?",
      options: ["Vyparí sa z riek, morí a mlák", "Prinesú ju lietadlá", "Vyrobia ju vtáky"],
      correct: 0,
      why: "Slnko zohreje vodu na zemi, tá sa vyparí a vystúpi do výšky.",
      tone: "info",
    },
  ],
  blesk: [
    {
      q: "Čo je blesk?",
      options: ["Obrovská elektrická iskra", "Padajúca hviezda", "Odraz slnka"],
      correct: 0,
      why: "Blesk je obrovská iskra elektriny, ktorá preskočí v oblaku alebo do zeme.",
      tone: "info",
    },
    {
      q: "Čo je hrom?",
      options: [
        "Zvuk rozpáleného vzduchu, ktorý sa prudko roztiahne",
        "Mraky do seba narazia",
        "Hlas obra",
      ],
      correct: 0,
      why: "Blesk vzduch prudko rozpáli, ten sa roztiahne a buchne – to je hrom.",
      tone: "info",
    },
    {
      q: "Medzi bleskom a hromom napočítaš 6 sekúnd. Ako ďaleko je búrka?",
      options: ["Asi 2 km", "Asi 20 km", "Hneď vedľa"],
      correct: 0,
      why: "Sekundy vydelíme tromi: 6 ÷ 3 = 2 kilometre. To je blízko – treba ísť dnu!",
      tone: "info",
    },
    {
      q: "Počuješ hrom. Čo urobíš?",
      options: ["Idem hneď dnu", "Dohrám zápas", "Schovám sa pod strom"],
      correct: 0,
      why: "Ak počuješ hrom, blesk ťa môže zasiahnuť. Choď do budovy alebo do auta.",
      tone: "safe",
    },
    {
      q: "Môže blesk udrieť dvakrát na to isté miesto?",
      options: ["Áno, často do vysokých budov", "Nie, nikdy", "Len v zime"],
      correct: 0,
      why: "Do vysokých veží a stožiarov udiera blesk aj veľakrát za rok.",
      tone: "info",
    },
    {
      q: "Čo počas búrky nedržíš v ruke?",
      options: ["Dáždnik alebo kovovú palicu", "Plyšovú hračku", "Knihu doma"],
      correct: 0,
      why: "Dlhé a kovové predmety vonku pritiahnu blesk ľahšie.",
      tone: "danger",
    },
    {
      q: "Ako dlho počkáš po poslednom hrome, kým pôjdeš von?",
      options: ["Aspoň pol hodiny", "Ani minútu", "Celý týždeň"],
      correct: 0,
      why: "Blesk môže udrieť aj na konci búrky. Bezpečné je počkať aspoň 30 minút.",
      tone: "safe",
    },
    {
      q: "Prečo vidíš blesk skôr, ako počuješ hrom?",
      options: ["Svetlo je oveľa rýchlejšie ako zvuk", "Hrom je lenivý", "Uši sú pomalšie ako oči"],
      correct: 0,
      why: "Svetlo letí obrovskou rýchlosťou, zvuk prejde len asi kilometer za 3 sekundy.",
      tone: "info",
    },
  ],
  duha: [
    {
      q: "Kedy môžeš uvidieť dúhu?",
      options: ["Keď svieti slnko a zároveň prší", "V noci pri mesiaci", "Len v zime"],
      correct: 0,
      why: "Dúhu tvoria slnečné lúče v dažďových kvapkách.",
      tone: "info",
    },
    {
      q: "Kde musíš mať slnko, keď hľadáš dúhu?",
      options: ["Za chrbtom", "Pred sebou", "Nad hlavou"],
      correct: 0,
      why: "Dúha je vždy na opačnej strane oblohy ako slnko.",
      tone: "info",
    },
    {
      q: "Čo robia dažďové kvapky so svetlom?",
      options: ["Rozdelia ho na farby", "Zjedia ho", "Zmenia ho na teplo"],
      correct: 0,
      why: "Kvapka svetlo ohne a odrazí, pričom každá farba sa ohne trochu inak.",
      tone: "info",
    },
    {
      q: "Ktorá farba je na dúhe úplne hore?",
      options: ["Červená", "Fialová", "Zelená"],
      correct: 0,
      why: "Na hlavnej dúhe je červená vonku (hore) a fialová vnútri (dole).",
      tone: "info",
    },
    {
      q: "Aký tvar má dúha v skutočnosti?",
      options: ["Celý kruh", "Štvorec", "Rovná čiara"],
      correct: 0,
      why: "Dúha je kruh. Zo zeme vidíme len jeho časť, z lietadla aj celý.",
      tone: "info",
    },
    {
      q: "Čo nerobíš, keď hľadáš dúhu?",
      options: ["Nepozerám sa priamo do slnka", "Nepozerám sa na oblohu", "Nedýcham"],
      correct: 0,
      why: "Pohľad do slnka poškodzuje oči – a dúha je aj tak na druhej strane.",
      tone: "danger",
    },
    {
      q: "Kde si dúhu vyrobíš aj sám?",
      options: ["Pri rozprašovači vody na slnku", "V tmavej pivnici", "V mrazničke"],
      correct: 0,
      why: "Jemné kvapky vody na slnku fungujú ako dažďové kvapky.",
      tone: "safe",
    },
    {
      q: "Dá sa k dúhe dobehnúť?",
      options: ["Nie, stále sa vzďaľuje", "Áno, za 5 minút", "Áno, ale len na bicykli"],
      correct: 0,
      why: "Dúha nie je vec na jednom mieste – vidíš ju vždy pod rovnakým uhlom, preto sa posúva s tebou.",
      tone: "info",
    },
  ],
  povodne: [
    {
      q: "Čo je povodeň?",
      options: [
        "Keď sa rieka vyleje z koryta",
        "Keď v rieke nie je voda",
        "Veľká mláka na ihrisku",
      ],
      correct: 0,
      why: "Pri povodni je v rieke toľko vody, že sa rozleje do okolia.",
      tone: "info",
    },
    {
      q: "Kedy povodeň vzniká najčastejšie?",
      options: [
        "Po veľmi silnom alebo dlhom daždi",
        "Keď je jasno a sucho",
        "Keď fúka slabý vetrík",
      ],
      correct: 0,
      why: "Veľa dažďa alebo rýchle topenie snehu naplní potoky a rieky.",
      tone: "info",
    },
    {
      q: "Prečo pri dlhom daždi voda steká po zemi?",
      options: [
        "Pôda je plná vody ako nasiaknutá špongia",
        "Zem je hladká ako sklo",
        "Voda nemá rada zem",
      ],
      correct: 0,
      why: "Keď je pôda nasiaknutá, ďalšiu vodu už neprijme a tá steká do potokov.",
      tone: "info",
    },
    {
      q: "Potok je rozvodnený, vyzerá plytko. Čo urobíš?",
      options: ["Nevojdem do neho", "Prebrodím ho", "Skočím doň"],
      correct: 0,
      why: "Aj plytká tečúca voda ťa môže prevrhnúť a odniesť.",
      tone: "danger",
    },
    {
      q: "Voda stúpa k domu. Kam pôjdete?",
      options: ["Vyššie – na kopec alebo hore do domu", "Do pivnice", "K rieke pozrieť sa"],
      correct: 0,
      why: "Pred vodou sa uteká vždy vyššie, pivnica sa zaplaví ako prvá.",
      tone: "safe",
    },
    {
      q: "Na zemi v dome je voda. Čoho sa nedotýkaš?",
      options: ["Zásuviek a spotrebičov", "Plyšového macka", "Svojej bundy"],
      correct: 0,
      why: "Voda vedie elektrinu – zásuvky a spotrebiče sú vtedy veľmi nebezpečné.",
      tone: "danger",
    },
    {
      q: "Koho počúvaš pri povodni?",
      options: ["Hasičov, záchranárov a dospelých", "Nikoho", "Len kamaráta"],
      correct: 0,
      why: "Záchranári vedia, kde je bezpečne a kedy treba odísť.",
      tone: "safe",
    },
    {
      q: "Aké číslo voláš, keď je niekto v ohrození?",
      options: ["112", "123", "999"],
      correct: 0,
      why: "112 je tiesňové číslo – voláme ho, keď je niekto naozaj v nebezpečenstve.",
      tone: "safe",
    },
  ],
};

/** Správna odpoveď nesmie byť stále prvá – možnosti posunieme podľa poradia otázky (stabilne). */
function rotate(q: Q, i: number): Q {
  const n = q.options.length;
  const k = (i * 2 + 1) % n;
  return {
    ...q,
    options: [...q.options.slice(k), ...q.options.slice(0, k)],
    correct: (q.correct - k + n) % n,
  };
}

export const NEW_KIDS_QUIZ: Record<string, Q[]> = Object.fromEntries(
  Object.entries(RAW).map(([slug, list]) => [slug, list.map(rotate)]),
);
