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

/** Oblasti pre zoznam okresov — zoradené podľa počtu zasiahnutých okresov. */
export function regionsForOkresy(okresy: string[]): string[] {
  const tally = new Map<string, number>();
  for (const o of okresy) {
    const region = OKRES_REGION[o];
    if (!region) continue;
    tally.set(region, (tally.get(region) ?? 0) + 1);
  }
  return [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([r]) => r);
}
