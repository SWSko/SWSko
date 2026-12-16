/** Stanice IMGW (synoptické, hodinové dáta) so súradnicami a regiónom. */
export type ImgwStation = {
  /** identifikátor stanice v IMGW API */
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** Nadmorská výška v metroch */
  elev: number;
  okres: string;
};

export const IMGW_STATIONS: ImgwStation[] = [
  { id: "12295", name: "Białystok", lat: 53.1333, lon: 23.1643, elev: 135, okres: "Białostocki" },
  { id: "12600", name: "Bielsko Biała", lat: 49.8225, lon: 19.0444, elev: 313, okres: "Bielski" },
  { id: "12235", name: "Chojnice", lat: 53.6955, lon: 17.557, elev: 152, okres: "Chojnicki" },
  {
    id: "12550",
    name: "Częstochowa",
    lat: 50.7965,
    lon: 19.1241,
    elev: 253,
    okres: "Częstochowski",
  },
  { id: "12160", name: "Elbląg", lat: 54.1522, lon: 19.4088, elev: 8, okres: "Elbląski" },
  { id: "12155", name: "Gdańsk", lat: 54.3776, lon: 18.4661, elev: 138, okres: "Trójmiejski" },
  { id: "12300", name: "Gorzów", lat: 52.7368, lon: 15.2288, elev: 72, okres: "Gorzowski" },
  { id: "12135", name: "Hel", lat: 54.6036, lon: 18.8114, elev: 1, okres: "Gdański" },
  {
    id: "12500",
    name: "Jelenia Góra",
    lat: 50.8997,
    lon: 15.729,
    elev: 331,
    okres: "Jeleniogórski",
  },
  { id: "12435", name: "Kalisz", lat: 51.7611, lon: 18.091, elev: 109, okres: "Kaliski" },
  {
    id: "12650",
    name: "Kasprowy Wierch",
    lat: 49.2325,
    lon: 19.9817,
    elev: 1991,
    okres: "Nowotarski",
  },
  { id: "12560", name: "Katowice", lat: 50.2406, lon: 19.033, elev: 284, okres: "Katowicki" },
  { id: "12570", name: "Kielce", lat: 50.8703, lon: 20.6275, elev: 267, okres: "Kielecki" },
  { id: "12105", name: "Koszalin", lat: 54.1944, lon: 16.1722, elev: 30, okres: "Koszaliński" },
  { id: "12488", name: "Kozienice", lat: 51.5829, lon: 21.5478, elev: 113, okres: "Radomski" },
  { id: "12345", name: "Koło", lat: 52.2, lon: 18.6667, elev: 97, okres: "Koniński" },
  { id: "12100", name: "Kołobrzeg", lat: 54.1756, lon: 15.5834, elev: 6, okres: "Koszaliński" },
  { id: "12566", name: "Kraków", lat: 50.0778, lon: 19.7847, elev: 237, okres: "Krakowski" },
  { id: "12670", name: "Krosno", lat: 49.6887, lon: 21.7706, elev: 278, okres: "Krośnieński" },
  { id: "12185", name: "Kętrzyn", lat: 54.0768, lon: 21.3753, elev: 103, okres: "Olsztyński" },
  { id: "12520", name: "Kłodzko", lat: 50.4349, lon: 16.6614, elev: 292, okres: "Wałbrzyski" },
  {
    id: "12415",
    name: "Legnica",
    lat: 51.2101,
    lon: 16.1619,
    elev: 121,
    okres: "Legnicko-głogowski",
  },
  { id: "12690", name: "Lesko", lat: 49.4701, lon: 22.3304, elev: 362, okres: "Krośnieński" },
  { id: "12418", name: "Leszno", lat: 51.8403, lon: 16.5749, elev: 90, okres: "Leszczyński" },
  { id: "12495", name: "Lublin", lat: 51.2167, lon: 22.4, elev: 238, okres: "Lubelski" },
  { id: "12125", name: "Lębork", lat: 54.5392, lon: 17.7501, elev: 18, okres: "Słupski" },
  { id: "12280", name: "Mikołajki", lat: 53.8029, lon: 21.5701, elev: 119, okres: "Olsztyński" },
  { id: "12270", name: "Mława", lat: 53.1128, lon: 20.3841, elev: 149, okres: "Ciechanowski" },
  { id: "12660", name: "Nowy Sącz", lat: 49.6218, lon: 20.6971, elev: 293, okres: "Nowosądecki" },
  { id: "12272", name: "Olsztyn", lat: 53.7838, lon: 20.4927, elev: 151, okres: "Olsztyński" },
  { id: "12530", name: "Opole", lat: 50.6712, lon: 17.926, elev: 173, okres: "Opolski" },
  { id: "12285", name: "Ostrołęka", lat: 53.0862, lon: 21.5757, elev: 97, okres: "Ostrołęcki" },
  { id: "12230", name: "Piła", lat: 53.1514, lon: 16.7378, elev: 60, okres: "Pilski" },
  { id: "12001", name: "Platforma", lat: 55.5, lon: 18.2, elev: 5, okres: "Trójmiejski" },
  { id: "12330", name: "Poznań", lat: 52.4211, lon: 16.8264, elev: 86, okres: "Miasto Poznań" },
  { id: "12695", name: "Przemyśl", lat: 49.785, lon: 22.7673, elev: 193, okres: "Przemyski" },
  { id: "12360", name: "Płock", lat: 52.5468, lon: 19.7064, elev: 103, okres: "Płocki" },
  { id: "12540", name: "Racibórz", lat: 50.0919, lon: 18.2193, elev: 195, okres: "Rybnicki" },
  {
    id: "12210",
    name: "Resko",
    lat: 53.7667,
    lon: 15.4167,
    elev: 58,
    okres: "Szczecinecko-pyrzycki",
  },
  { id: "12580", name: "Rzeszów", lat: 50.0413, lon: 21.999, elev: 209, okres: "Rzeszowski" },
  {
    id: "12585",
    name: "Sandomierz",
    lat: 50.6827,
    lon: 21.749,
    elev: 185,
    okres: "Sandomiersko-jędrzejowski",
  },
  { id: "12385", name: "Siedlce", lat: 52.1677, lon: 22.2901, elev: 155, okres: "Siedlecki" },
  { id: "12469", name: "Sulejów", lat: 51.3667, lon: 19.8833, elev: 190, okres: "Piotrkowski" },
  { id: "12195", name: "Suwałki", lat: 54.1118, lon: 22.9309, elev: 177, okres: "Suwalski" },
  { id: "12205", name: "Szczecin", lat: 53.3953, lon: 14.6231, elev: 1, okres: "Miasto Szczecin" },
  {
    id: "12215",
    name: "Szczecinek",
    lat: 53.7079,
    lon: 16.6994,
    elev: 139,
    okres: "Szczecinecko-pyrzycki",
  },
  { id: "12310", name: "Słubice", lat: 52.3509, lon: 14.5607, elev: 23, okres: "Gorzowski" },
  { id: "12575", name: "Tarnów", lat: 50.0138, lon: 20.987, elev: 220, okres: "Tarnowski" },
  { id: "12399", name: "Terespol", lat: 52.0755, lon: 23.6161, elev: 131, okres: "Bialski" },
  { id: "12250", name: "Toruń", lat: 53.0333, lon: 18.5833, elev: 69, okres: "Bydgosko-toruński" },
  { id: "12115", name: "Ustka", lat: 54.5805, lon: 16.8619, elev: 2, okres: "Słupski" },
  {
    id: "12375",
    name: "Warszawa",
    lat: 52.1628,
    lon: 20.9611,
    elev: 106,
    okres: "Miasto Warszawa",
  },
  { id: "12455", name: "Wieluń", lat: 51.221, lon: 18.5696, elev: 180, okres: "Sieradzki" },
  { id: "12424", name: "Wrocław", lat: 51.1022, lon: 16.8858, elev: 120, okres: "Miasto Wrocław" },
  { id: "12497", name: "Włodawa", lat: 51.55, lon: 23.55, elev: 173, okres: "Bialski" },
  { id: "12625", name: "Zakopane", lat: 49.299, lon: 19.9489, elev: 819, okres: "Nowotarski" },
  { id: "12595", name: "Zamość", lat: 50.7231, lon: 23.252, elev: 213, okres: "Chełmsko-zamojski" },
  {
    id: "12400",
    name: "Zielona Góra",
    lat: 51.9355,
    lon: 15.5064,
    elev: 143,
    okres: "Zielonogórski",
  },
  { id: "12120", name: "Łeba", lat: 54.761, lon: 17.5555, elev: 1, okres: "Słupski" },
  { id: "12465", name: "Łódź", lat: 51.7219, lon: 19.3981, elev: 187, okres: "Miasto Łódź" },
  { id: "12510", name: "Śnieżka", lat: 50.7361, lon: 15.74, elev: 1603, okres: "Jeleniogórski" },
  { id: "12200", name: "Świnoujście", lat: 53.9105, lon: 14.2471, elev: 4, okres: "Szczeciński" },
];

export const IMGW_BY_ID = new Map(IMGW_STATIONS.map((s) => [s.id, s]));
export const IMGW_BY_NAME = new Map(IMGW_STATIONS.map((s) => [s.name.toLowerCase(), s]));

/** Horské stanice sa nezapočítavajú do teplotných prehľadov (rovnako ako na SK). */
export const PL_TEMP_MAX_ELEV = 1000;
