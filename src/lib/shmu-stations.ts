export type ShmuStation = { id: number; name: string; lat: number; lon: number; alt: number };

export const SHMU_STATIONS: ShmuStation[] = [
  { id: 11812, name: "Malý Javorník", lat: 48.2557, lon: 17.1526, alt: 581 },
  { id: 11813, name: "Bratislava – Koliba", lat: 48.1678, lon: 17.1058, alt: 287 },
  { id: 11816, name: "Bratislava – letisko", lat: 48.1703, lon: 17.2075, alt: 133 },
  { id: 11819, name: "Jaslovské Bohunice", lat: 48.4861, lon: 17.6639, alt: 174 },
  { id: 11826, name: "Piešťany", lat: 48.6131, lon: 17.8317, alt: 163 },
  { id: 11841, name: "Žilina – Hričov", lat: 49.2325, lon: 18.6142, alt: 309 },
  { id: 11855, name: "Nitra", lat: 48.2803, lon: 18.1339, alt: 134 },
  { id: 11856, name: "Mochovce", lat: 48.2889, lon: 18.455, alt: 260 },
  { id: 11858, name: "Hurbanovo", lat: 47.8725, lon: 18.1931, alt: 112 },
  { id: 11867, name: "Prievidza", lat: 48.7676, lon: 18.593, alt: 260 },
  { id: 11880, name: "Dudince", lat: 48.1697, lon: 18.8769, alt: 139 },
  { id: 11900, name: "Žiar nad Hronom", lat: 48.586, lon: 18.852, alt: 275 },
  { id: 11916, name: "Chopok", lat: 48.9433, lon: 19.5889, alt: 1995 },
  { id: 11918, name: "Liesek", lat: 49.3695, lon: 19.6782, alt: 692 },
  { id: 11927, name: "Boľkovce", lat: 48.3394, lon: 19.7339, alt: 214 },
  { id: 11930, name: "Lomnický štít", lat: 49.1953, lon: 20.2131, alt: 2635 },
  { id: 11933, name: "STRBSKE PLESO", lat: 49.1178, lon: 20.0624, alt: 1322 },
  { id: 11934, name: "Poprad", lat: 49.0681, lon: 20.2494, alt: 694 },
  { id: 11938, name: "Telgárt", lat: 48.8484, lon: 20.1877, alt: 906 },
  { id: 11952, name: "Poprad – Gánovce", lat: 49.0347, lon: 20.3233, alt: 703 },
  { id: 11958, name: "Kojšovská hoľa", lat: 48.7829, lon: 20.987, alt: 1247 },
  { id: 11968, name: "Košice – letisko", lat: 48.6708, lon: 21.2387, alt: 230 },
  { id: 11976, name: "Tisinec", lat: 49.2147, lon: 21.6464, alt: 216 },
  { id: 11978, name: "Trebišov – Milhostov", lat: 48.6631, lon: 21.7219, alt: 103 },
  { id: 11993, name: "Kamenica nad Cirochou", lat: 48.9347, lon: 21.9944, alt: 175 },
  { id: 11995, name: "Spisska Nova Ves Fld", lat: 48.933, lon: 20.55, alt: 495 },
];

export const SHMU_STATION_MAP: Record<number, ShmuStation> = Object.fromEntries(
  SHMU_STATIONS.map((s) => [s.id, s]),
);
