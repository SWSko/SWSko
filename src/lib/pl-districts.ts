import type { DistrictCenter } from "@/lib/district-centers";

/**
 * 73 poľských regiónov (NUTS 3) so súradnicami stredov.
 */
export const PL_DISTRICT_CENTERS: DistrictCenter[] = [
  { name: "Bialski", lat: 51.7449, lon: 23.1502 },
  { name: "Białostocki", lat: 53.208, lon: 23.1339 },
  { name: "Bielski", lat: 49.7117, lon: 19.0188 },
  { name: "Bydgosko-toruński", lat: 53.1083, lon: 18.4478 },
  { name: "Bytomski", lat: 50.5543, lon: 18.826 },
  { name: "Chełmsko-zamojski", lat: 50.798, lon: 23.2417 },
  { name: "Chojnicki", lat: 53.8757, lon: 17.5965 },
  { name: "Ciechanowski", lat: 52.8317, lon: 20.4707 },
  { name: "Częstochowski", lat: 50.8018, lon: 19.2824 },
  { name: "Elbląski", lat: 53.7377, lon: 19.7844 },
  { name: "Ełcki", lat: 53.902, lon: 22.0416 },
  { name: "Gdański", lat: 54.3657, lon: 18.46 },
  { name: "Gliwicki", lat: 50.3538, lon: 18.5964 },
  { name: "Gorzowski", lat: 52.594, lon: 15.3222 },
  { name: "Grudziądzki", lat: 53.2016, lon: 19.1056 },
  { name: "Inowrocławski", lat: 52.8512, lon: 17.905 },
  { name: "Jeleniogórski", lat: 51.0585, lon: 15.7148 },
  { name: "Kaliski", lat: 51.6609, lon: 17.8534 },
  { name: "Katowicki", lat: 50.2403, lon: 19.0096 },
  { name: "Kielecki", lat: 50.9437, lon: 20.836 },
  { name: "Koniński", lat: 52.3086, lon: 18.0948 },
  { name: "Koszaliński", lat: 54.0812, lon: 16.2467 },
  { name: "Krakowski", lat: 50.0643, lon: 20.1172 },
  { name: "Krośnieński", lat: 49.4849, lon: 22.057 },
  { name: "Legnicko-głogowski", lat: 51.4451, lon: 16.2185 },
  { name: "Leszczyński", lat: 52.1076, lon: 16.5173 },
  { name: "Lubelski", lat: 51.2769, lon: 22.7097 },
  { name: "Miasto Kraków", lat: 50.0513, lon: 19.9767 },
  { name: "Miasto Poznań", lat: 52.4025, lon: 16.918 },
  { name: "Miasto Szczecin", lat: 53.4169, lon: 14.6373 },
  { name: "Miasto Warszawa", lat: 52.2339, lon: 21.0596 },
  { name: "Miasto Wrocław", lat: 51.1237, lon: 16.9889 },
  { name: "Miasto Łódź", lat: 51.7743, lon: 19.4684 },
  { name: "Nowosądecki", lat: 49.5896, lon: 20.7738 },
  { name: "Nowotarski", lat: 49.5212, lon: 19.9201 },
  { name: "Nyski", lat: 50.5732, lon: 17.6213 },
  { name: "Olsztyński", lat: 53.7817, lon: 20.8441 },
  { name: "Opolski", lat: 50.692, lon: 18.1107 },
  { name: "Ostrołęcki", lat: 52.8577, lon: 21.5286 },
  { name: "Oświęcimski", lat: 50.0881, lon: 19.4885 },
  { name: "Pilski", lat: 53.0382, lon: 16.8095 },
  { name: "Piotrkowski", lat: 51.3093, lon: 19.7128 },
  { name: "Poznański", lat: 52.4239, lon: 16.8627 },
  { name: "Przemyski", lat: 49.9944, lon: 22.6849 },
  { name: "Puławski", lat: 51.4143, lon: 22.1613 },
  { name: "Płocki", lat: 52.5943, lon: 19.7465 },
  { name: "Radomski", lat: 51.4151, lon: 21.1102 },
  { name: "Rybnicki", lat: 50.0533, lon: 18.4866 },
  { name: "Rzeszowski", lat: 50.0614, lon: 21.9397 },
  { name: "Sandomiersko-jędrzejowski", lat: 50.6815, lon: 20.7221 },
  { name: "Siedlecki", lat: 52.1502, lon: 22.1286 },
  { name: "Sieradzki", lat: 51.5026, lon: 18.8023 },
  { name: "Skierniewicki", lat: 52.0531, lon: 19.7088 },
  { name: "Sosnowiecki", lat: 50.483, lon: 19.4864 },
  { name: "Starogardzki", lat: 53.9057, lon: 18.7626 },
  { name: "Suwalski", lat: 53.788, lon: 22.841 },
  { name: "Szczecinecko-pyrzycki", lat: 53.3813, lon: 15.7071 },
  { name: "Szczeciński", lat: 53.4603, lon: 14.8308 },
  { name: "Słupski", lat: 54.2544, lon: 17.2813 },
  { name: "Tarnobrzeski", lat: 50.2937, lon: 21.8322 },
  { name: "Tarnowski", lat: 50.0218, lon: 20.9394 },
  { name: "Trójmiejski", lat: 54.3957, lon: 18.6246 },
  { name: "Tyski", lat: 50.057, lon: 18.8716 },
  { name: "Warszawski wschodni", lat: 52.2985, lon: 21.3619 },
  { name: "Warszawski zachodni", lat: 52.2266, lon: 20.7847 },
  { name: "Wałbrzyski", lat: 50.5872, lon: 16.5841 },
  { name: "Wrocławski", lat: 51.139, lon: 17.0606 },
  { name: "Włocławski", lat: 52.6739, lon: 18.935 },
  { name: "Zielonogórski", lat: 51.8588, lon: 15.523 },
  { name: "Łomżyński", lat: 52.9478, lon: 22.6172 },
  { name: "Łódzki", lat: 51.7696, lon: 19.4963 },
  { name: "Świecki", lat: 53.4994, lon: 17.9956 },
  { name: "Żyrardowski", lat: 51.9662, lon: 20.5621 },
];

const BY_NAME = new Map(
  PL_DISTRICT_CENTERS.map((d) => [d.name.toLowerCase().replace(/\s*-\s*/g, "-"), d]),
);

export function plDistrictCenter(name: string): DistrictCenter | undefined {
  return BY_NAME.get(
    name
      .trim()
      .toLowerCase()
      .replace(/\s*-\s*/g, "-"),
  );
}

/** Hranice krajiny s malým presahom – filtrovanie bleskov a radarových dát. */
export const PL_BOUNDS = { minLat: 48.9, maxLat: 55.0, minLon: 13.9, maxLon: 24.3 } as const;

/** Výrez radarovej mozaiky OPERA pre Poľsko (s malým presahom za hranice). */
export const PL_RADAR_BOUNDS = { south: 48.6, west: 13.5, north: 55.3, east: 24.7 } as const;
