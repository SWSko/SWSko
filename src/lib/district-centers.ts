/** Ťažiská okresov SR – predpočítané z public/data/sk-districts.geojson. */
export type DistrictCenter = { name: string; lat: number; lon: number };

export const DISTRICT_CENTERS: DistrictCenter[] = [
  { name: "Bánovce nad Bebravou", lat: 48.7454, lon: 18.2358 },
  { name: "Banská Bystrica", lat: 48.7569, lon: 19.2227 },
  { name: "Banská Štiavnica", lat: 48.4422, lon: 18.8923 },
  { name: "Bardejov", lat: 49.2673, lon: 21.2943 },
  { name: "Bratislava I", lat: 48.1551, lon: 17.0993 },
  { name: "Bratislava II", lat: 48.1251, lon: 17.2049 },
  { name: "Bratislava III", lat: 48.2068, lon: 17.1237 },
  { name: "Bratislava IV", lat: 48.2183, lon: 17.0501 },
  { name: "Bratislava V", lat: 48.0793, lon: 17.1178 },
  { name: "Brezno", lat: 48.8026, lon: 19.7535 },
  { name: "Bytča", lat: 49.2529, lon: 18.5341 },
  { name: "Čadca", lat: 49.3873, lon: 18.7679 },
  { name: "Detva", lat: 48.5432, lon: 19.4573 },
  { name: "Dolný Kubín", lat: 49.2279, lon: 19.2944 },
  { name: "Dunajská Streda", lat: 48.0091, lon: 17.5883 },
  { name: "Galanta", lat: 48.1643, lon: 17.7103 },
  { name: "Gelnica", lat: 48.8301, lon: 20.8152 },
  { name: "Hlohovec", lat: 48.4282, lon: 17.7966 },
  { name: "Humenné", lat: 49.0276, lon: 21.9649 },
  { name: "Ilava", lat: 48.9945, lon: 18.2649 },
  { name: "Kežmarok", lat: 49.2164, lon: 20.4079 },
  { name: "Komárno", lat: 47.8726, lon: 18.0402 },
  { name: "Košice - okolie", lat: 48.7074, lon: 21.2177 },
  { name: "Košice I", lat: 48.7669, lon: 21.2114 },
  { name: "Košice II", lat: 48.6654, lon: 21.2002 },
  { name: "Košice III", lat: 48.7393, lon: 21.3047 },
  { name: "Košice IV", lat: 48.683, lon: 21.2941 },
  { name: "Krupina", lat: 48.2826, lon: 19.0145 },
  { name: "Kysucké Nové Mesto", lat: 49.3055, lon: 18.7956 },
  { name: "Levice", lat: 48.1721, lon: 18.7138 },
  { name: "Levoča", lat: 49.0242, lon: 20.6568 },
  { name: "Liptovský Mikuláš", lat: 49.0642, lon: 19.7639 },
  { name: "Lučenec", lat: 48.3431, lon: 19.6443 },
  { name: "Malacky", lat: 48.4401, lon: 17.1324 },
  { name: "Martin", lat: 49.0262, lon: 18.9252 },
  { name: "Medzilaborce", lat: 49.2319, lon: 21.9164 },
  { name: "Michalovce", lat: 48.6726, lon: 21.9408 },
  { name: "Myjava", lat: 48.7395, lon: 17.5588 },
  { name: "Námestovo", lat: 49.4338, lon: 19.3472 },
  { name: "Nitra", lat: 48.288, lon: 18.1472 },
  { name: "Nové Mesto nad Váhom", lat: 48.7478, lon: 17.8134 },
  { name: "Nové Zámky", lat: 48.0084, lon: 18.346 },
  { name: "Partizánske", lat: 48.6059, lon: 18.3369 },
  { name: "Pezinok", lat: 48.3377, lon: 17.2885 },
  { name: "Piešťany", lat: 48.5953, lon: 17.7454 },
  { name: "Poltár", lat: 48.4972, lon: 19.737 },
  { name: "Poprad", lat: 49.1016, lon: 20.1657 },
  { name: "Považská Bystrica", lat: 49.1413, lon: 18.4331 },
  { name: "Prešov", lat: 48.9984, lon: 21.2077 },
  { name: "Prievidza", lat: 48.7827, lon: 18.5661 },
  { name: "Púchov", lat: 49.1263, lon: 18.2899 },
  { name: "Revúca", lat: 48.594, lon: 20.176 },
  { name: "Rimavská Sobota", lat: 48.4237, lon: 20.0465 },
  { name: "Rožňava", lat: 48.6883, lon: 20.4585 },
  { name: "Ružomberok", lat: 49.026, lon: 19.2551 },
  { name: "Sabinov", lat: 49.1394, lon: 20.9818 },
  { name: "Senec", lat: 48.1633, lon: 17.3401 },
  { name: "Senica", lat: 48.6379, lon: 17.2862 },
  { name: "Skalica", lat: 48.7708, lon: 17.202 },
  { name: "Snina", lat: 49.0222, lon: 22.2428 },
  { name: "Sobrance", lat: 48.7723, lon: 22.2004 },
  { name: "Spišská Nová Ves", lat: 48.9216, lon: 20.6005 },
  { name: "Stará Ľubovňa", lat: 49.2963, lon: 20.7169 },
  { name: "Stropkov", lat: 49.2058, lon: 21.7018 },
  { name: "Svidník", lat: 49.2423, lon: 21.5418 },
  { name: "Šaľa", lat: 48.1333, lon: 17.8943 },
  { name: "Topoľčany", lat: 48.5671, lon: 18.0867 },
  { name: "Trebišov", lat: 48.5286, lon: 21.7874 },
  { name: "Trenčín", lat: 48.8889, lon: 18.0741 },
  { name: "Trnava", lat: 48.453, lon: 17.5433 },
  { name: "Turčianske Teplice", lat: 48.8487, lon: 18.8619 },
  { name: "Tvrdošín", lat: 49.3451, lon: 19.6366 },
  { name: "Veľký Krtíš", lat: 48.2084, lon: 19.3052 },
  { name: "Vranov nad Topľou", lat: 48.9701, lon: 21.6224 },
  { name: "Zlaté Moravce", lat: 48.4093, lon: 18.419 },
  { name: "Zvolen", lat: 48.521, lon: 19.2257 },
  { name: "Žarnovica", lat: 48.459, lon: 18.6626 },
  { name: "Žiar nad Hronom", lat: 48.6247, lon: 18.8558 },
  { name: "Žilina", lat: 49.1885, lon: 18.7766 },
];

const BY_NAME = new Map(
  DISTRICT_CENTERS.map((d) => [d.name.toLowerCase().replace(/\s*-\s*/g, "-"), d]),
);

export function districtCenter(name: string): DistrictCenter | undefined {
  return BY_NAME.get(
    name
      .trim()
      .toLowerCase()
      .replace(/\s*-\s*/g, "-"),
  );
}

/** Zoznam okresov pre zvolenú krajinu. */
export async function districtsOf(country: "SK" | "CZ"): Promise<DistrictCenter[]> {
  if (country === "CZ") {
    const { CZ_DISTRICT_CENTERS } = await import("@/lib/cz-districts");
    return CZ_DISTRICT_CENTERS;
  }
  return DISTRICT_CENTERS;
}
