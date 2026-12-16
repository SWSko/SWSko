export type ShmuStation = { id: number; name: string; lat: number; lon: number };

/** Katalóg automatických meteostaníc SHMÚ (klimatologický indikatív `ind_kli`). */
export const SHMU_STATIONS: ShmuStation[] = [
  { id: 11800, name: "Holíč", lat: 48.8188, lon: 17.1761 },
  { id: 11801, name: "Kuchyňa", lat: 48.3956, lon: 17.1189 },
  { id: 11803, name: "Trenčín", lat: 48.8664, lon: 17.9994 },
  { id: 11805, name: "Senica", lat: 48.6891, lon: 17.4031 },
  { id: 11806, name: "Myjava", lat: 48.7533, lon: 17.5603 },
  { id: 11810, name: "Bratislava - Mlynská Dolina", lat: 48.1522, lon: 17.0678 },
  { id: 11812, name: "Malý Javorník", lat: 48.2557, lon: 17.1526 },
  { id: 11813, name: "Bratislava - Koliba", lat: 48.1678, lon: 17.1058 },
  { id: 11815, name: "Pezinok - Grinava", lat: 48.2725, lon: 17.2456 },
  { id: 11816, name: "Bratislava - Letisko", lat: 48.1703, lon: 17.2075 },
  { id: 11817, name: "Kráľová pri Senci", lat: 48.1982, lon: 17.5135 },
  { id: 11818, name: "Gabčíkovo", lat: 47.8977, lon: 17.5662 },
  { id: 11819, name: "Jaslovské Bohunice", lat: 48.4861, lon: 17.6639 },
  { id: 11820, name: "Žihárec", lat: 48.0714, lon: 17.8881 },
  { id: 11826, name: "Piešťany", lat: 48.6131, lon: 17.8317 },
  { id: 11833, name: "Modra - Piesok", lat: 48.3728, lon: 17.2739 },
  { id: 11835, name: "Moravský Svätý Ján", lat: 48.5817, lon: 16.9942 },
  { id: 11838, name: "Kamanová", lat: 48.4703, lon: 18.1028 },
  { id: 11839, name: "Uhrovec", lat: 48.7414, lon: 18.3414 },
  { id: 11841, name: "Dolný Hričov", lat: 49.2325, lon: 18.6142 },
  { id: 11849, name: "Žikava", lat: 48.4583, lon: 18.3884 },
  { id: 11855, name: "Nitra", lat: 48.2803, lon: 18.1339 },
  { id: 11856, name: "Mochovce", lat: 48.2889, lon: 18.455 },
  { id: 11857, name: "Turzovka", lat: 49.4016, lon: 18.6268 },
  { id: 11858, name: "Hurbanovo", lat: 47.8725, lon: 18.1931 },
  { id: 11862, name: "Beluša", lat: 49.0658, lon: 18.3164 },
  { id: 11865, name: "Žilina", lat: 49.2114, lon: 18.7711 },
  { id: 11866, name: "Čadca", lat: 49.4308, lon: 18.8091 },
  { id: 11867, name: "Prievidza", lat: 48.7676, lon: 18.593 },
  { id: 11868, name: "Oravská Lesná", lat: 49.3679, lon: 19.1825 },
  { id: 11869, name: "Rabča", lat: 49.4787, lon: 19.4836 },
  { id: 11890, name: "Oravské Veselé", lat: 49.4667, lon: 19.3833 },
  { id: 11892, name: "Oravský Podzámok", lat: 49.2611, lon: 19.3571 },
  { id: 11872, name: "Ružomberok", lat: 49.0816, lon: 19.3034 },
  { id: 11876, name: "Podbanské", lat: 49.1435, lon: 19.9019 },
  { id: 11893, name: "Žabokreky pri Martine", lat: 49.0266, lon: 18.9198 },
  { id: 11874, name: "Liptovský Hrádok", lat: 49.0403, lon: 19.7173 },
  { id: 11878, name: "Liptovský Mikuláš", lat: 49.0974, lon: 19.5903 },
  { id: 11879, name: "Kremnické Bane", lat: 48.7348, lon: 18.9081 },
  { id: 11880, name: "Dudince", lat: 48.1697, lon: 18.8769 },
  { id: 11881, name: "Želiezovce", lat: 48.0492, lon: 18.6584 },
  { id: 11883, name: "Veľké Lovce", lat: 48.0561, lon: 18.3354 },
  { id: 11884, name: "Mužla", lat: 47.8005, lon: 18.5957 },
  { id: 11894, name: "Donovaly", lat: 48.8751, lon: 19.2235 },
  { id: 11897, name: "Turčianske Teplice", lat: 48.8592, lon: 18.855 },
  { id: 11898, name: "Banská Bystrica", lat: 48.7334, lon: 19.1151 },
  { id: 11900, name: "Žiar nad Hronom", lat: 48.5857, lon: 18.8504 },
  { id: 11901, name: "Banská Štiavnica", lat: 48.4491, lon: 18.9197 },
  { id: 11902, name: "Bzovík", lat: 48.3186, lon: 19.0925 },
  { id: 11903, name: "Sliač", lat: 48.639, lon: 19.1395 },
  { id: 11904, name: "Vígľaš", lat: 48.5437, lon: 19.3201 },
  { id: 11905, name: "Dolné Plachtince", lat: 48.2031, lon: 19.3117 },
  { id: 11908, name: "Liptovská Osada", lat: 48.9506, lon: 19.2722 },
  { id: 11910, name: "Lom nad Rimavicou", lat: 48.6439, lon: 19.6492 },
  { id: 11916, name: "Chopok", lat: 48.9433, lon: 19.5889 },
  { id: 11917, name: "Brezno", lat: 48.8003, lon: 19.6365 },
  { id: 11918, name: "Liesek", lat: 49.3695, lon: 19.6782 },
  { id: 11919, name: "Oravice", lat: 49.3014, lon: 19.7494 },
  { id: 11926, name: "Málinec", lat: 48.5183, lon: 19.6615 },
  { id: 11927, name: "Boľkovce", lat: 48.3394, lon: 19.7339 },
  { id: 11930, name: "Lomnický Štít", lat: 49.1953, lon: 20.2131 },
  { id: 11931, name: "Skalnaté Pleso", lat: 49.1894, lon: 20.2342 },
  { id: 11933, name: "Štrbské Pleso", lat: 49.1178, lon: 20.0624 },
  { id: 11934, name: "Poprad", lat: 49.0681, lon: 20.2494 },
  { id: 11935, name: "Tatranská Lomnica", lat: 49.1664, lon: 20.2853 },
  { id: 11936, name: "Tatranská Javorina", lat: 49.2639, lon: 20.1394 },
  { id: 11938, name: "Telgárt", lat: 48.8484, lon: 20.1877 },
  { id: 11941, name: "Ratková", lat: 48.5925, lon: 20.0917 },
  { id: 11942, name: "Rimavská Sobota", lat: 48.3736, lon: 20.0086 },
  { id: 11944, name: "Rožňava", lat: 48.6522, lon: 20.5355 },
  { id: 11945, name: "Švedlár", lat: 48.8132, lon: 20.7098 },
  { id: 11946, name: "Štós", lat: 48.7181, lon: 20.7954 },
  { id: 11947, name: "Moldava nad Bodvou", lat: 48.6151, lon: 21.0051 },
  { id: 11949, name: "Spišské Vlachy", lat: 48.9442, lon: 20.802 },
  { id: 11950, name: "Podolínec", lat: 49.2621, lon: 20.5427 },
  { id: 11951, name: "Červený Kláštor", lat: 49.3872, lon: 20.4225 },
  { id: 11952, name: "Gánovce", lat: 49.0347, lon: 20.3233 },
  { id: 11953, name: "Revúca", lat: 48.6929, lon: 20.115 },
  { id: 11955, name: "Prešov", lat: 49.03, lon: 21.3044 },
  { id: 11957, name: "Stará Lesná", lat: 49.1514, lon: 20.2894 },
  { id: 11958, name: "Kojšovská hoľa", lat: 48.7829, lon: 20.987 },
  { id: 11959, name: "Tatranská Polianka", lat: 49.1217, lon: 20.1858 },
  { id: 11961, name: "Plaveč nad Popradom", lat: 49.2601, lon: 20.8422 },
  { id: 11962, name: "Bardejov", lat: 49.285, lon: 21.2709 },
  { id: 11963, name: "Jakubovany", lat: 49.1084, lon: 21.1393 },
  { id: 11966, name: "Čaklov", lat: 48.9028, lon: 21.6314 },
  { id: 11967, name: "Zlatá Baňa", lat: 48.9499, lon: 21.4204 },
  { id: 11968, name: "Košice", lat: 48.6708, lon: 21.2387 },
  { id: 11969, name: "Košice - Podhradová", lat: 48.7532, lon: 21.2453 },
  { id: 11970, name: "Silica", lat: 48.5549, lon: 20.523 },
  { id: 11974, name: "Roztoky", lat: 49.3964, lon: 21.4922 },
  { id: 11976, name: "Tisinec", lat: 49.2147, lon: 21.6464 },
  { id: 11977, name: "Medzilaborce - Borov", lat: 49.3016, lon: 21.884 },
  { id: 11978, name: "Trebišov", lat: 48.6631, lon: 21.7219 },
  { id: 11979, name: "Somotor", lat: 48.3907, lon: 21.8063 },
  { id: 11982, name: "Michalovce", lat: 48.7322, lon: 21.8861 },
  { id: 11984, name: "Orechová", lat: 48.7086, lon: 22.2241 },
  { id: 11992, name: "Osadné", lat: 49.14, lon: 22.1508 },
  { id: 11993, name: "Kamenica nad Cirochou", lat: 48.9347, lon: 21.9944 },
  { id: 11995, name: "Vysoká nad Uhom", lat: 48.633, lon: 22.1003 },
];

export const SHMU_STATION_MAP: Record<number, ShmuStation> = Object.fromEntries(
  SHMU_STATIONS.map((s) => [s.id, s]),
);

/** Vysokohorské stanice, kde by teplota nad 30 °C bola chybou senzora. */
const MOUNTAIN_STATIONS = new Set([
  "Chopok",
  "Lomnický Štít",
  "Skalnaté Pleso",
  "Kasprov Vrch",
  "Štrbské Pleso",
  "Kojšovská hoľa",
]);

/**
 * Filter chybných meraní SHMÚ (občasné výpadky senzorov hlásia napr. 49,9 °C).
 * Rozsah je nastavený s rezervou nad slovenské rekordy (+40,3 °C / −41 °C).
 */
export function isPlausibleTemp(temp: number, stationName?: string): boolean {
  if (!Number.isFinite(temp) || temp > 42 || temp < -45) return false;
  if (stationName && MOUNTAIN_STATIONS.has(stationName) && temp > 30) return false;
  return true;
}

/**
 * Stanice vylúčené z nočných miním – merajú spoľahlivo len denné maximá,
 * v noci posielajú nesprávne (neaktualizované) hodnoty.
 */
const NIGHT_MIN_EXCLUDED_IDS = new Set([11953]); // Revúca
const NIGHT_MIN_EXCLUDED_NAMES = new Set(["Revúca"]);

/** True, ak sa stanica nemá započítavať do nočných miním. */
export function isExcludedFromNightMin(
  stationId?: number | string | null,
  stationName?: string | null,
): boolean {
  const num = Number(String(stationId ?? "").replace(/\D+/g, ""));
  if (Number.isFinite(num) && NIGHT_MIN_EXCLUDED_IDS.has(num)) return true;
  if (stationName && NIGHT_MIN_EXCLUDED_NAMES.has(stationName.trim())) return true;
  return false;
}

/**
 * Vysokohorské stanice vylúčené zo všetkých teplotných prehľadov a textov
 * (zostávajú v databáze, používajú sa napr. pri vetre).
 */
const TEMP_EXCLUDED_NAMES = new Set([
  "Lomnický Štít",
  "Chopok",
  "Skalnaté Pleso",
  "Tatranská Javorina",
  "Štrbské Pleso",
  "Kojšovská hoľa",
]);

/** True, ak sa stanica nemá zobrazovať v teplotných prehľadoch a extrémoch. */
export function isExcludedFromTemp(stationName?: string | null): boolean {
  return !!stationName && TEMP_EXCLUDED_NAMES.has(stationName.trim());
}

/**
 * Vysokohorská stanica (vrchol, hrebeň) – vietor tam fúka takmer stále,
 * preto z nej nechodia upozornenia ľuďom v dolinách.
 */
export function isMountainStation(name: string): boolean {
  return isExcludedFromTemp(name) || /hoľa|štít/i.test(name);
}
