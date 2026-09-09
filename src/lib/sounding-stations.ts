/** Aerologické (rádiosondážne) stanice strednej Európy — klientsky bezpečný zoznam. */
export type SoundingStation = {
  id: string;
  name: string;
  country: string;
  elevation: number;
};

export const SOUNDING_STATIONS: SoundingStation[] = [
  { id: "11035", name: "Viedeň – Hohe Warte", country: "Rakúsko", elevation: 202 },
  { id: "11747", name: "Prostějov", country: "Česko", elevation: 216 },
  { id: "11520", name: "Praha – Libuš", country: "Česko", elevation: 303 },
  { id: "12843", name: "Budapešť – Pestszentlőrinc", country: "Maďarsko", elevation: 139 },
  { id: "11952", name: "Poprad – Gánovce", country: "Slovensko", elevation: 706 },
  { id: "12425", name: "Wrocław", country: "Poľsko", elevation: 116 },
  { id: "14015", name: "Ľubľana – Brnik", country: "Slovinsko", elevation: 362 },
  { id: "14240", name: "Záhreb – Maksimir", country: "Chorvátsko", elevation: 123 },
];

export const DEFAULT_SOUNDING_STATION = "11035";

export function soundingStationName(id: string): string {
  return SOUNDING_STATIONS.find((s) => s.id === id)?.name ?? id;
}
