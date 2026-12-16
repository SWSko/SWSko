import type { DistrictCenter } from "@/lib/district-centers";

/**
 * 76 českých okresov (vrátane Prahy) so súradnicami stredov.
 * Použité pri predpovediach, hláseniach a priraďovaní staníc.
 */
export const CZ_DISTRICT_CENTERS: DistrictCenter[] = [
  { name: "Benešov", lat: 49.7817, lon: 14.6869 },
  { name: "Beroun", lat: 49.9639, lon: 14.0722 },
  { name: "Blansko", lat: 49.3634, lon: 16.6437 },
  { name: "Brno-město", lat: 49.1951, lon: 16.6068 },
  { name: "Brno-venkov", lat: 49.15, lon: 16.5 },
  { name: "Bruntál", lat: 49.9884, lon: 17.4647 },
  { name: "Břeclav", lat: 48.7589, lon: 16.882 },
  { name: "Česká Lípa", lat: 50.6855, lon: 14.5378 },
  { name: "České Budějovice", lat: 48.9745, lon: 14.4743 },
  { name: "Český Krumlov", lat: 48.8106, lon: 14.3151 },
  { name: "Děčín", lat: 50.7821, lon: 14.2148 },
  { name: "Domažlice", lat: 49.4406, lon: 12.9294 },
  { name: "Frýdek-Místek", lat: 49.6833, lon: 18.35 },
  { name: "Havlíčkův Brod", lat: 49.6078, lon: 15.58 },
  { name: "Hodonín", lat: 48.8489, lon: 17.1327 },
  { name: "Hradec Králové", lat: 50.2092, lon: 15.8328 },
  { name: "Cheb", lat: 50.0796, lon: 12.374 },
  { name: "Chomutov", lat: 50.4605, lon: 13.4178 },
  { name: "Chrudim", lat: 49.9511, lon: 15.7956 },
  { name: "Jablonec nad Nisou", lat: 50.7243, lon: 15.1711 },
  { name: "Jeseník", lat: 50.2294, lon: 17.2044 },
  { name: "Jičín", lat: 50.4365, lon: 15.3512 },
  { name: "Jihlava", lat: 49.3961, lon: 15.5912 },
  { name: "Jindřichův Hradec", lat: 49.1448, lon: 15.0033 },
  { name: "Karlovy Vary", lat: 50.2306, lon: 12.8712 },
  { name: "Karviná", lat: 49.854, lon: 18.5417 },
  { name: "Kladno", lat: 50.1476, lon: 14.1028 },
  { name: "Klatovy", lat: 49.3955, lon: 13.2952 },
  { name: "Kolín", lat: 50.0281, lon: 15.2003 },
  { name: "Kroměříž", lat: 49.2979, lon: 17.3931 },
  { name: "Kutná Hora", lat: 49.9484, lon: 15.2682 },
  { name: "Liberec", lat: 50.7663, lon: 15.0543 },
  { name: "Litoměřice", lat: 50.5342, lon: 14.1319 },
  { name: "Louny", lat: 50.3565, lon: 13.7969 },
  { name: "Mělník", lat: 50.3506, lon: 14.474 },
  { name: "Mladá Boleslav", lat: 50.4114, lon: 14.903 },
  { name: "Most", lat: 50.503, lon: 13.6362 },
  { name: "Náchod", lat: 50.4145, lon: 16.1656 },
  { name: "Nový Jičín", lat: 49.5941, lon: 18.01 },
  { name: "Nymburk", lat: 50.1859, lon: 15.0413 },
  { name: "Olomouc", lat: 49.5938, lon: 17.2509 },
  { name: "Opava", lat: 49.9387, lon: 17.9026 },
  { name: "Ostrava-město", lat: 49.8209, lon: 18.2625 },
  { name: "Pardubice", lat: 50.0343, lon: 15.7812 },
  { name: "Pelhřimov", lat: 49.431, lon: 15.2231 },
  { name: "Písek", lat: 49.3088, lon: 14.1475 },
  { name: "Plzeň-jih", lat: 49.55, lon: 13.45 },
  { name: "Plzeň-město", lat: 49.7384, lon: 13.3736 },
  { name: "Plzeň-sever", lat: 49.88, lon: 13.35 },
  { name: "Prachatice", lat: 49.013, lon: 14.0 },
  { name: "Praha", lat: 50.0755, lon: 14.4378 },
  { name: "Praha-východ", lat: 50.05, lon: 14.65 },
  { name: "Praha-západ", lat: 49.95, lon: 14.3 },
  { name: "Prostějov", lat: 49.472, lon: 17.1118 },
  { name: "Přerov", lat: 49.4551, lon: 17.4509 },
  { name: "Příbram", lat: 49.6899, lon: 14.0104 },
  { name: "Rakovník", lat: 50.1043, lon: 13.7333 },
  { name: "Rokycany", lat: 49.7425, lon: 13.5947 },
  { name: "Rychnov nad Kněžnou", lat: 50.1633, lon: 16.2751 },
  { name: "Semily", lat: 50.6035, lon: 15.3324 },
  { name: "Sokolov", lat: 50.1814, lon: 12.6402 },
  { name: "Strakonice", lat: 49.261, lon: 13.9021 },
  { name: "Svitavy", lat: 49.7554, lon: 16.4685 },
  { name: "Šumperk", lat: 49.9653, lon: 16.9706 },
  { name: "Tábor", lat: 49.4144, lon: 14.6578 },
  { name: "Tachov", lat: 49.7959, lon: 12.6318 },
  { name: "Teplice", lat: 50.6404, lon: 13.8245 },
  { name: "Trutnov", lat: 50.561, lon: 15.9127 },
  { name: "Třebíč", lat: 49.2149, lon: 15.8814 },
  { name: "Uherské Hradiště", lat: 49.0698, lon: 17.4597 },
  { name: "Ústí nad Labem", lat: 50.6607, lon: 14.0323 },
  { name: "Ústí nad Orlicí", lat: 49.9737, lon: 16.3936 },
  { name: "Vsetín", lat: 49.3387, lon: 17.9962 },
  { name: "Vyškov", lat: 49.2775, lon: 16.9989 },
  { name: "Zlín", lat: 49.2265, lon: 17.6683 },
  { name: "Znojmo", lat: 48.8555, lon: 16.0488 },
  { name: "Žďár nad Sázavou", lat: 49.5628, lon: 15.9396 },
];

const BY_NAME = new Map(
  CZ_DISTRICT_CENTERS.map((d) => [d.name.toLowerCase().replace(/\s*-\s*/g, "-"), d]),
);

export function czDistrictCenter(name: string): DistrictCenter | undefined {
  return BY_NAME.get(
    name
      .trim()
      .toLowerCase()
      .replace(/\s*-\s*/g, "-"),
  );
}

/** Hranice ČR s malým presahom – filtrovanie bleskov a radarových dát. */
export const CZ_BOUNDS = { minLat: 48.4, maxLat: 51.2, minLon: 12.0, maxLon: 18.9 } as const;
