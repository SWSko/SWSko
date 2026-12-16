/** Aerologické (rádiosondážne) stanice strednej Európy — klientsky bezpečný zoznam. */
export type SoundingStation = {
  id: string;
  name: string;
  country: string;
  elevation: number;
  lat: number;
  lon: number;
  region: string;
};

export const SOUNDING_STATIONS: SoundingStation[] = [
  {
    id: "11035",
    name: "Viedeň – Hohe Warte",
    country: "Rakúsko",
    elevation: 202,
    lat: 48.25,
    lon: 16.37,
    region: "východného Rakúska, západného Slovenska a južnej Moravy",
  },
  {
    id: "11747",
    name: "Prostějov",
    country: "Česko",
    elevation: 216,
    lat: 49.45,
    lon: 17.13,
    region: "Moravy, západného Slovenska a priľahlej časti Sliezska",
  },
  {
    id: "11520",
    name: "Praha – Libuš",
    country: "Česko",
    elevation: 303,
    lat: 50.01,
    lon: 14.45,
    region: "Čiech a západnej časti strednej Európy",
  },
  {
    id: "12843",
    name: "Budapešť – Pestszentlőrinc",
    country: "Maďarsko",
    elevation: 139,
    lat: 47.43,
    lon: 19.18,
    region: "stredného Maďarska a južného Slovenska",
  },
  {
    id: "11952",
    name: "Poprad – Gánovce",
    country: "Slovensko",
    elevation: 706,
    lat: 49.03,
    lon: 20.32,
    region: "severného a východného Slovenska, Tatier a priľahlého Poľska",
  },
  {
    id: "12425",
    name: "Wrocław",
    country: "Poľsko",
    elevation: 116,
    lat: 51.13,
    lon: 16.98,
    region: "Dolného Sliezska a juhozápadného Poľska",
  },
  {
    id: "14015",
    name: "Ľubľana – Brnik",
    country: "Slovinsko",
    elevation: 362,
    lat: 46.25,
    lon: 14.48,
    region: "Slovinska a juhovýchodnej časti Álp",
  },
  {
    id: "14240",
    name: "Záhreb – Maksimir",
    country: "Chorvátsko",
    elevation: 123,
    lat: 45.82,
    lon: 16.03,
    region: "severného Chorvátska a Panónskej panvy",
  },
];

export const DEFAULT_SOUNDING_STATION = "11035";

export function soundingStationName(id: string): string {
  return SOUNDING_STATIONS.find((s) => s.id === id)?.name ?? id;
}

export function soundingStationRegion(id: string): string {
  return SOUNDING_STATIONS.find((station) => station.id === id)?.region ?? "okolia stanice";
}
