/**
 * Priradenie okresov k tradičným geografickým oblastiam Slovenska.
 * Používa sa na slovný popis zrážok („Záhorie, Orava…“) namiesto zoznamu okresov.
 */
export const OKRES_REGION: Record<string, string> = {
  // Bratislava a okolie
  "Bratislava I": "Bratislava a okolie",
  "Bratislava II": "Bratislava a okolie",
  "Bratislava III": "Bratislava a okolie",
  "Bratislava IV": "Bratislava a okolie",
  "Bratislava V": "Bratislava a okolie",
  Pezinok: "Bratislava a okolie",
  Senec: "Bratislava a okolie",
  // Záhorie
  Malacky: "Záhorie",
  Senica: "Záhorie",
  Skalica: "Záhorie",
  Myjava: "Záhorie",
  // Podunajská nížina
  Trnava: "Podunajská nížina",
  Hlohovec: "Podunajská nížina",
  Galanta: "Podunajská nížina",
  "Dunajská Streda": "Podunajská nížina",
  Šaľa: "Podunajská nížina",
  Komárno: "Podunajská nížina",
  "Nové Zámky": "Podunajská nížina",
  // Považie
  Piešťany: "Považie",
  "Nové Mesto nad Váhom": "Považie",
  Trenčín: "Považie",
  Ilava: "Považie",
  Púchov: "Považie",
  "Považská Bystrica": "Považie",
  Bytča: "Považie",
  Žilina: "Považie",
  // Ponitrie a horná Nitra
  Nitra: "Ponitrie",
  "Zlaté Moravce": "Ponitrie",
  Topoľčany: "Ponitrie",
  Partizánske: "Ponitrie",
  "Bánovce nad Bebravou": "Ponitrie",
  Prievidza: "horná Nitra",
  // Kysuce, Orava, Turiec, Liptov
  Čadca: "Kysuce",
  "Kysucké Nové Mesto": "Kysuce",
  "Dolný Kubín": "Orava",
  Námestovo: "Orava",
  Tvrdošín: "Orava",
  Martin: "Turiec",
  "Turčianske Teplice": "Turiec",
  "Liptovský Mikuláš": "Liptov",
  Ružomberok: "Liptov",
  // Pohronie a Horehronie
  "Banská Bystrica": "Pohronie",
  Zvolen: "Pohronie",
  Detva: "Pohronie",
  "Banská Štiavnica": "Pohronie",
  "Žiar nad Hronom": "Pohronie",
  Žarnovica: "Pohronie",
  Brezno: "Horehronie",
  // Tekov, Hont, Novohrad
  Levice: "Tekov a Hont",
  Krupina: "Tekov a Hont",
  "Veľký Krtíš": "Novohrad",
  Lučenec: "Novohrad",
  Poltár: "Novohrad",
  // Gemer
  "Rimavská Sobota": "Gemer",
  Revúca: "Gemer",
  Rožňava: "Gemer",
  // Spiš
  Poprad: "Spiš",
  Kežmarok: "Spiš",
  Levoča: "Spiš",
  "Spišská Nová Ves": "Spiš",
  Gelnica: "Spiš",
  "Stará Ľubovňa": "Spiš",
  // Šariš
  Prešov: "Šariš",
  Sabinov: "Šariš",
  Bardejov: "Šariš",
  Svidník: "Šariš",
  Stropkov: "Šariš",
  // Zemplín
  Humenné: "Zemplín",
  Snina: "Zemplín",
  Medzilaborce: "Zemplín",
  "Vranov nad Topľou": "Zemplín",
  Michalovce: "Zemplín",
  Sobrance: "Zemplín",
  Trebišov: "Zemplín",
  // Košická kotlina
  "Košice I": "Košická kotlina",
  "Košice II": "Košická kotlina",
  "Košice III": "Košická kotlina",
  "Košice IV": "Košická kotlina",
  "Košice - okolie": "Košická kotlina",
};

/** Genitívne tvary oblastí pre spojenia typu „sever Zemplína“. */
const REGION_GENITIVE: Record<string, string> = {
  Záhorie: "Záhoria",
  "Podunajská nížina": "Podunajskej nížiny",
  Považie: "Považia",
  Ponitrie: "Ponitria",
  "horná Nitra": "hornej Nitry",
  Kysuce: "Kysúc",
  Orava: "Oravy",
  Turiec: "Turca",
  Liptov: "Liptova",
  Pohronie: "Pohronia",
  Horehronie: "Horehronia",
  "Tekov a Hont": "Tekova a Hontu",
  Novohrad: "Novohradu",
  Gemer: "Gemera",
  Spiš: "Spiša",
  Šariš: "Šariša",
  Zemplín: "Zemplína",
  "Košická kotlina": "Košickej kotliny",
  "Bratislava a okolie": "Bratislavy a okolia",
};

/** Hrubé zaradenie okresu v rámci oblasti (pre čiastočné zásahy). */
const OKRES_SUBAREA: Record<string, "sever" | "juh" | "západ" | "východ"> = {
  // Zemplín
  Medzilaborce: "sever",
  Snina: "sever",
  Humenné: "sever",
  "Vranov nad Topľou": "západ",
  Michalovce: "juh",
  Sobrance: "východ",
  Trebišov: "juh",
  // Šariš
  Bardejov: "sever",
  Svidník: "sever",
  Stropkov: "sever",
  Prešov: "juh",
  Sabinov: "juh",
  // Spiš
  Kežmarok: "sever",
  "Stará Ľubovňa": "sever",
  Poprad: "západ",
  Levoča: "juh",
  "Spišská Nová Ves": "juh",
  Gelnica: "juh",
  // Považie
  Piešťany: "juh",
  "Nové Mesto nad Váhom": "juh",
  Trenčín: "juh",
  Ilava: "sever",
  Púchov: "sever",
  "Považská Bystrica": "sever",
  Bytča: "sever",
  Žilina: "sever",
  // Podunajská nížina
  Trnava: "západ",
  Hlohovec: "západ",
  Galanta: "západ",
  "Dunajská Streda": "západ",
  Šaľa: "východ",
  Komárno: "východ",
  "Nové Zámky": "východ",
  // Pohronie
  "Banská Bystrica": "sever",
  Zvolen: "juh",
  Detva: "juh",
  "Banská Štiavnica": "juh",
  "Žiar nad Hronom": "západ",
  Žarnovica: "západ",
};

const REGION_SIZES = (() => {
  const sizes = new Map<string, number>();
  for (const region of Object.values(OKRES_REGION)) {
    sizes.set(region, (sizes.get(region) ?? 0) + 1);
  }
  return sizes;
})();

/**
 * Oblasti pre zoznam okresov — vymenujú sa len výraznejšie zasiahnuté oblasti.
 * Ak je zasiahnutá len časť veľkej oblasti, doplní sa smer („sever Zemplína“).
 */
export function regionsForOkresy(okresy: string[]): string[] {
  const tally = new Map<string, string[]>();
  for (const o of okresy) {
    const region = OKRES_REGION[o];
    if (!region) continue;
    const list = tally.get(region) ?? [];
    list.push(o);
    tally.set(region, list);
  }
  const entries = [...tally.entries()].sort((a, b) => b[1].length - a[1].length);
  if (!entries.length) return [];
  const top = entries[0]![1].length;

  const result: string[] = [];
  for (const [region, hits] of entries) {
    const size = REGION_SIZES.get(region) ?? hits.length;
    const share = hits.length / size;
    const isTop = region === entries[0]![0];
    // slabo zasiahnuté oblasti (1 okres z veľkej oblasti a málo oproti maximu) vynecháme
    if (!isTop && hits.length < 2 && share < 0.5) continue;
    if (!isTop && hits.length < top / 2 && share < 0.5) continue;

    if (share >= 0.6 || size <= 2) {
      result.push(region);
      continue;
    }
    // čiastočný zásah — skúsime pomenovať časť oblasti
    const dirs = new Map<string, number>();
    for (const o of hits) {
      const d = OKRES_SUBAREA[o];
      if (d) dirs.set(d, (dirs.get(d) ?? 0) + 1);
    }
    const dominant = [...dirs.entries()].sort((a, b) => b[1] - a[1])[0];
    const genitive = REGION_GENITIVE[region];
    if (dominant && genitive && dominant[1] >= hits.length / 2) {
      result.push(`${dominant[0]} ${genitive}`);
    } else {
      result.push(region);
    }
  }
  return result;
}


/** Akuzatívne tvary oblastí pre spojenia typu „zasahujú Oravu“. */
const REGION_ACCUSATIVE: Record<string, string> = {
  Záhorie: "Záhorie",
  "Podunajská nížina": "Podunajskú nížinu",
  Považie: "Považie",
  Ponitrie: "Ponitrie",
  "horná Nitra": "hornú Nitru",
  Kysuce: "Kysuce",
  Orava: "Oravu",
  Turiec: "Turiec",
  Liptov: "Liptov",
  Pohronie: "Pohronie",
  Horehronie: "Horehronie",
  "Tekov a Hont": "Tekov a Hont",
  Novohrad: "Novohrad",
  Gemer: "Gemer",
  Spiš: "Spiš",
  Šariš: "Šariš",
  Zemplín: "Zemplín",
  "Košická kotlina": "Košickú kotlinu",
  "Bratislava a okolie": "Bratislavu a okolie",
};

/**
 * Prevedie názov oblasti do akuzatívu („Orava“ → „Oravu“).
 * Tvary so smerom („sever Zemplína“) ostávajú nezmenené — akuzatív je rovnaký.
 */
export function regionAccusative(label: string): string {
  return REGION_ACCUSATIVE[label] ?? label;
}
