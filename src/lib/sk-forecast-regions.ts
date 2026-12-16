/** Reprezentatívne body oblastí Slovenska pre predpoveď po oblastiach. */
export type ForecastPoint = {
  region: string;
  name: string;
  lat: number;
  lon: number;
  mountain?: boolean;
};

export const FORECAST_POINTS: ForecastPoint[] = [
  { region: "Bratislava a okolie", name: "Bratislava", lat: 48.15, lon: 17.11 },
  { region: "Záhorie", name: "Malacky", lat: 48.44, lon: 17.02 },
  { region: "Záhorie", name: "Senica", lat: 48.68, lon: 17.37 },
  { region: "Podunajská nížina", name: "Dunajská Streda", lat: 47.99, lon: 17.62 },
  { region: "Podunajská nížina", name: "Nové Zámky", lat: 47.99, lon: 18.16 },
  { region: "Považie", name: "Trenčín", lat: 48.89, lon: 18.04 },
  { region: "Považie", name: "Žilina", lat: 49.22, lon: 18.74 },
  { region: "Ponitrie", name: "Nitra", lat: 48.31, lon: 18.09 },
  { region: "horná Nitra", name: "Prievidza", lat: 48.77, lon: 18.62 },
  { region: "Kysuce", name: "Čadca", lat: 49.44, lon: 18.79 },
  { region: "Orava", name: "Dolný Kubín", lat: 49.21, lon: 19.3 },
  { region: "Orava", name: "Námestovo", lat: 49.41, lon: 19.48 },
  { region: "Turiec", name: "Martin", lat: 49.07, lon: 18.92 },
  { region: "Liptov", name: "Liptovský Mikuláš", lat: 49.08, lon: 19.61 },
  { region: "Pohronie", name: "Banská Bystrica", lat: 48.74, lon: 19.15 },
  { region: "Pohronie", name: "Zvolen", lat: 48.58, lon: 19.12 },
  { region: "Horehronie", name: "Brezno", lat: 48.8, lon: 19.64 },
  { region: "Tekov a Hont", name: "Levice", lat: 48.22, lon: 18.6 },
  { region: "Novohrad", name: "Lučenec", lat: 48.33, lon: 19.67 },
  { region: "Gemer", name: "Rimavská Sobota", lat: 48.38, lon: 20.02 },
  { region: "Gemer", name: "Rožňava", lat: 48.66, lon: 20.53 },
  { region: "Spiš", name: "Poprad", lat: 49.06, lon: 20.3 },
  { region: "Spiš", name: "Spišská Nová Ves", lat: 48.94, lon: 20.56 },
  { region: "Šariš", name: "Prešov", lat: 49.0, lon: 21.24 },
  { region: "Šariš", name: "Bardejov", lat: 49.29, lon: 21.28 },
  { region: "Zemplín", name: "Humenné", lat: 48.93, lon: 21.91 },
  { region: "Zemplín", name: "Michalovce", lat: 48.75, lon: 21.92 },
  { region: "Košická kotlina", name: "Košice", lat: 48.72, lon: 21.26 },
  { region: "Hory", name: "Lomnický štít (2634 m)", lat: 49.2, lon: 20.21, mountain: true },
  { region: "Hory", name: "Chopok (2004 m)", lat: 48.94, lon: 19.59, mountain: true },
  { region: "Hory", name: "Veľká Fatra – Krížna (1574 m)", lat: 48.88, lon: 19.07, mountain: true },
];

export const REGION_ORDER = [
  "Bratislava a okolie",
  "Záhorie",
  "Podunajská nížina",
  "Považie",
  "Ponitrie",
  "horná Nitra",
  "Kysuce",
  "Orava",
  "Turiec",
  "Liptov",
  "Pohronie",
  "Horehronie",
  "Tekov a Hont",
  "Novohrad",
  "Gemer",
  "Spiš",
  "Šariš",
  "Zemplín",
  "Košická kotlina",
];

/** Odborné poznatky o orografii a klíme Slovenska pre jazykový model. */
export const OROGRAPHY_RULES = `
- Kotliny (Orava, Liptov, Turiec, Spiš/Poprad, Horehronie, Gemer, Zemplín, Košická kotlina) majú pri jasnej a bezveternej noci výrazné radiačné ochladenie – minimá bývajú o 3–8 °C nižšie ako na nížinách a hrozia hmly a prízemné mrazy (jar/jeseň).
- Pri tlakovej výši v jeseni a zime vznikajú teplotné inverzie: v nížinách a kotlinách nízka oblačnosť a hmla, na horách nad ~1000–1500 m slnečno a tepľejšie.
- Severné až severozápadné prúdenie: návetrie Kysúc, Oravy, Tatier a Beskýd (viac oblačnosti, zrážok, v zime sneženie), záveterný juh (Podunajsko, Novohrad, Gemer) suchší a jasnejší.
- Južné prúdenie: fénový efekt na severnej strane hôr (Liptov, Spiš, Poprad), silné padavé vetry v Tatrách, Vysokých Tatrách a Nízkych Tatrách; zrážky viac na juhu stredného Slovenska.
- Silný severozápadný vietor zosilňuje v Bratislave a na Záhorí (Malé Karpaty, Devínska brána), aj na Považí.
- Búrky v lete vznikajú najprv nad horami (Nízke Tatry, Veľká Fatra, Slovenské rudohorie, Malé Karpaty) popoludní, večer sa môžu presúvať na nížiny; na juhu (Podunajsko, juh stredného Slovenska) býva najvyššie CAPE.
- Teplota klesá s výškou približne o 0,6–0,7 °C na 100 m; hrebene Tatier sú v teplom polroku často o 15–20 °C chladnejšie ako nížiny, snehová čiara súvisí s výškou nulovej izotermy (sneženie ~300 m pod ňou).
- Najteplejšie oblasti: Podunajská nížina, Bratislava, Východoslovenská nížina (Michalovce, Trebišov). Najchladnejšie obývané: Orava, Liptov, Poprad.
`.trim();
