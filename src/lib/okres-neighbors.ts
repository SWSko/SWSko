/** Susedné okresy SR – predpočítané zo štátnych hraníc okresov (public/data/sk-districts.geojson). */
export const OKRES_NEIGHBORS: Record<string, string[]> = {
  "Bratislava I": ["Bratislava II", "Bratislava III", "Bratislava IV", "Bratislava V"],
  "Bratislava II": ["Bratislava I", "Bratislava III", "Bratislava V", "Senec"],
  "Bratislava III": ["Bratislava I", "Bratislava II", "Bratislava IV", "Pezinok", "Senec"],
  "Bratislava IV": ["Bratislava I", "Bratislava III", "Bratislava V", "Malacky", "Pezinok"],
  "Bratislava V": ["Bratislava I", "Bratislava II", "Bratislava IV", "Senec"],
  "Malacky": ["Bratislava IV", "Pezinok", "Senica", "Trnava"],
  "Pezinok": ["Bratislava III", "Bratislava IV", "Malacky", "Senec", "Trnava"],
  "Senec": ["Bratislava II", "Bratislava III", "Bratislava V", "Dunajská Streda", "Galanta", "Pezinok", "Trnava"],
  "Dunajská Streda": ["Galanta", "Komárno", "Senec"],
  "Galanta": ["Dunajská Streda", "Hlohovec", "Komárno", "Nitra", "Senec", "Trnava", "Šaľa"],
  "Hlohovec": ["Galanta", "Nitra", "Piešťany", "Topoľčany", "Trnava"],
  "Piešťany": ["Hlohovec", "Myjava", "Nové Mesto nad Váhom", "Topoľčany", "Trnava"],
  "Senica": ["Malacky", "Myjava", "Skalica", "Trnava"],
  "Skalica": ["Myjava", "Senica"],
  "Trnava": ["Galanta", "Hlohovec", "Malacky", "Myjava", "Pezinok", "Piešťany", "Senec", "Senica"],
  "Bánovce nad Bebravou": ["Nové Mesto nad Váhom", "Partizánske", "Prievidza", "Topoľčany", "Trenčín"],
  "Ilava": ["Považská Bystrica", "Prievidza", "Púchov", "Trenčín", "Žilina"],
  "Myjava": ["Nové Mesto nad Váhom", "Piešťany", "Senica", "Skalica", "Trnava"],
  "Nové Mesto nad Váhom": ["Bánovce nad Bebravou", "Myjava", "Piešťany", "Topoľčany", "Trenčín"],
  "Partizánske": ["Bánovce nad Bebravou", "Prievidza", "Topoľčany", "Zlaté Moravce", "Žarnovica"],
  "Považská Bystrica": ["Bytča", "Ilava", "Púchov", "Čadca", "Žilina"],
  "Prievidza": ["Bánovce nad Bebravou", "Ilava", "Martin", "Partizánske", "Trenčín", "Turčianske Teplice", "Žarnovica", "Žiar nad Hronom", "Žilina"],
  "Púchov": ["Ilava", "Považská Bystrica"],
  "Trenčín": ["Bánovce nad Bebravou", "Ilava", "Nové Mesto nad Váhom", "Prievidza"],
  "Komárno": ["Dunajská Streda", "Galanta", "Nové Zámky", "Šaľa"],
  "Levice": ["Banská Štiavnica", "Krupina", "Nitra", "Nové Zámky", "Veľký Krtíš", "Zlaté Moravce", "Žarnovica"],
  "Nitra": ["Galanta", "Hlohovec", "Levice", "Nové Zámky", "Topoľčany", "Zlaté Moravce", "Šaľa"],
  "Nové Zámky": ["Komárno", "Levice", "Nitra", "Šaľa"],
  "Šaľa": ["Galanta", "Komárno", "Nitra", "Nové Zámky"],
  "Topoľčany": ["Bánovce nad Bebravou", "Hlohovec", "Nitra", "Nové Mesto nad Váhom", "Partizánske", "Piešťany", "Zlaté Moravce"],
  "Zlaté Moravce": ["Levice", "Nitra", "Partizánske", "Topoľčany", "Žarnovica"],
  "Bytča": ["Považská Bystrica", "Čadca", "Žilina"],
  "Čadca": ["Bytča", "Dolný Kubín", "Kysucké Nové Mesto", "Námestovo", "Považská Bystrica", "Žilina"],
  "Dolný Kubín": ["Liptovský Mikuláš", "Martin", "Námestovo", "Ružomberok", "Tvrdošín", "Čadca", "Žilina"],
  "Kysucké Nové Mesto": ["Čadca", "Žilina"],
  "Liptovský Mikuláš": ["Brezno", "Dolný Kubín", "Poprad", "Ružomberok", "Tvrdošín"],
  "Martin": ["Banská Bystrica", "Dolný Kubín", "Prievidza", "Ružomberok", "Turčianske Teplice", "Žilina"],
  "Námestovo": ["Dolný Kubín", "Tvrdošín", "Čadca"],
  "Ružomberok": ["Banská Bystrica", "Brezno", "Dolný Kubín", "Liptovský Mikuláš", "Martin"],
  "Turčianske Teplice": ["Banská Bystrica", "Martin", "Prievidza", "Žiar nad Hronom"],
  "Tvrdošín": ["Dolný Kubín", "Liptovský Mikuláš", "Námestovo"],
  "Žilina": ["Bytča", "Dolný Kubín", "Ilava", "Kysucké Nové Mesto", "Martin", "Považská Bystrica", "Prievidza", "Čadca"],
  "Banská Bystrica": ["Brezno", "Martin", "Ružomberok", "Turčianske Teplice", "Zvolen", "Žiar nad Hronom"],
  "Banská Štiavnica": ["Krupina", "Levice", "Zvolen", "Žarnovica", "Žiar nad Hronom"],
  "Brezno": ["Banská Bystrica", "Detva", "Liptovský Mikuláš", "Poltár", "Poprad", "Revúca", "Rimavská Sobota", "Rožňava", "Ružomberok", "Zvolen"],
  "Detva": ["Brezno", "Lučenec", "Poltár", "Veľký Krtíš", "Zvolen"],
  "Krupina": ["Banská Štiavnica", "Levice", "Veľký Krtíš", "Zvolen"],
  "Lučenec": ["Detva", "Poltár", "Rimavská Sobota", "Veľký Krtíš"],
  "Poltár": ["Brezno", "Detva", "Lučenec", "Rimavská Sobota"],
  "Revúca": ["Brezno", "Rimavská Sobota", "Rožňava"],
  "Rimavská Sobota": ["Brezno", "Lučenec", "Poltár", "Revúca"],
  "Veľký Krtíš": ["Detva", "Krupina", "Levice", "Lučenec", "Zvolen"],
  "Zvolen": ["Banská Bystrica", "Banská Štiavnica", "Brezno", "Detva", "Krupina", "Veľký Krtíš", "Žiar nad Hronom"],
  "Žarnovica": ["Banská Štiavnica", "Levice", "Partizánske", "Prievidza", "Zlaté Moravce", "Žiar nad Hronom"],
  "Žiar nad Hronom": ["Banská Bystrica", "Banská Štiavnica", "Prievidza", "Turčianske Teplice", "Zvolen", "Žarnovica"],
  "Bardejov": ["Prešov", "Sabinov", "Stará Ľubovňa", "Svidník"],
  "Humenné": ["Medzilaborce", "Michalovce", "Snina", "Sobrance", "Stropkov", "Vranov nad Topľou"],
  "Kežmarok": ["Levoča", "Poprad", "Stará Ľubovňa"],
  "Levoča": ["Kežmarok", "Poprad", "Prešov", "Sabinov", "Spišská Nová Ves", "Stará Ľubovňa"],
  "Medzilaborce": ["Humenné", "Stropkov"],
  "Poprad": ["Brezno", "Kežmarok", "Levoča", "Liptovský Mikuláš", "Rožňava", "Spišská Nová Ves"],
  "Prešov": ["Bardejov", "Gelnica", "Košice - okolie", "Levoča", "Sabinov", "Spišská Nová Ves", "Svidník", "Vranov nad Topľou"],
  "Sabinov": ["Bardejov", "Levoča", "Prešov", "Stará Ľubovňa"],
  "Snina": ["Humenné", "Sobrance"],
  "Stará Ľubovňa": ["Bardejov", "Kežmarok", "Levoča", "Sabinov"],
  "Stropkov": ["Humenné", "Medzilaborce", "Svidník", "Vranov nad Topľou"],
  "Svidník": ["Bardejov", "Prešov", "Stropkov", "Vranov nad Topľou"],
  "Vranov nad Topľou": ["Humenné", "Košice - okolie", "Michalovce", "Prešov", "Stropkov", "Svidník", "Trebišov"],
  "Gelnica": ["Košice - okolie", "Prešov", "Rožňava", "Spišská Nová Ves"],
  "Košice I": ["Košice - okolie", "Košice II", "Košice III", "Košice IV"],
  "Košice II": ["Košice - okolie", "Košice I", "Košice IV"],
  "Košice III": ["Košice - okolie", "Košice I", "Košice IV"],
  "Košice IV": ["Košice - okolie", "Košice I", "Košice II", "Košice III"],
  "Košice - okolie": ["Gelnica", "Košice I", "Košice II", "Košice III", "Košice IV", "Prešov", "Rožňava", "Trebišov", "Vranov nad Topľou"],
  "Michalovce": ["Humenné", "Sobrance", "Trebišov", "Vranov nad Topľou"],
  "Rožňava": ["Brezno", "Gelnica", "Košice - okolie", "Poprad", "Revúca", "Spišská Nová Ves"],
  "Sobrance": ["Humenné", "Michalovce", "Snina"],
  "Spišská Nová Ves": ["Gelnica", "Levoča", "Poprad", "Prešov", "Rožňava"],
  "Trebišov": ["Košice - okolie", "Michalovce", "Vranov nad Topľou"],
};

export const OKRESY: string[] = Object.keys(OKRES_NEIGHBORS).sort((a, b) => a.localeCompare(b, "sk"));

export function normalizeOkres(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/** Okres + všetky priamo susediace okresy (normalizované na porovnávanie). */
export function okresWithNeighbors(okres: string): string[] {
  const match = OKRESY.find((o) => normalizeOkres(o) === normalizeOkres(okres));
  if (!match) return [normalizeOkres(okres)];
  return [match, ...(OKRES_NEIGHBORS[match] ?? [])].map(normalizeOkres);
}
