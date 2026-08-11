/** DOCASNE: ukazkove data pre snimky do navodu (?demo=1). */
export const isDemo = () =>
  typeof window !== "undefined" && window.location.search.includes("demo");

const now = Date.now();
const iso = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();

export const demoReports = [
  { id: "1", typ_javu: "Búrka", lokalita: "Piešťany", okres: "Piešťany", text_hlasenia: "Silná búrka s hromami", obrazok_url: null, author_id: null, author_name: "Peter", lat: 48.593, lon: 17.826, created_at: iso(4), is_auto: false },
  { id: "2", typ_javu: "Dážď", lokalita: "Piešťany", okres: "Piešťany", text_hlasenia: null, obrazok_url: null, author_id: null, author_name: "Jana", lat: 48.6, lon: 17.83, created_at: iso(9), is_auto: false },
  { id: "3", typ_javu: "Silný vietor", lokalita: "Vrbové", okres: "Piešťany", text_hlasenia: "Nárazy lámu konáre", obrazok_url: null, author_id: null, author_name: "Miro", lat: 48.62, lon: 17.72, created_at: iso(12), is_auto: false },
  { id: "4", typ_javu: "Krupobitie", lokalita: "Nitra", okres: "Nitra", text_hlasenia: "Krúpy veľkosti hrachu", obrazok_url: null, author_id: null, author_name: "Lucia", lat: 48.307, lon: 18.086, created_at: iso(6), is_auto: false },
  { id: "5", typ_javu: "Búrka", lokalita: "Trnava", okres: "Trnava", text_hlasenia: null, obrazok_url: null, author_id: null, author_name: "Tomáš", lat: 48.377, lon: 17.587, created_at: iso(15), is_auto: false },
  { id: "6", typ_javu: "Prívalový dážď", lokalita: "Zvolen", okres: "Zvolen", text_hlasenia: "Voda na ceste", obrazok_url: null, author_id: null, author_name: "Erik", lat: 48.575, lon: 19.126, created_at: iso(18), is_auto: false },
  { id: "7", typ_javu: "Vysoké teploty", lokalita: "Hurbanovo", okres: "Komárno", text_hlasenia: "Automatické hlásenie: 35,4 °C", obrazok_url: null, author_id: null, author_name: null, lat: 47.874, lon: 18.193, created_at: iso(21), is_auto: true },
  { id: "8", typ_javu: "Silný vietor", lokalita: "Poprad", okres: "Poprad", text_hlasenia: null, obrazok_url: null, author_id: null, author_name: "Adam", lat: 49.055, lon: 20.298, created_at: iso(25), is_auto: true },
  { id: "9", typ_javu: "Búrka", lokalita: "Košice", okres: "Košice I", text_hlasenia: "Prechádza búrková bunka", obrazok_url: null, author_id: null, author_name: "Simona", lat: 48.72, lon: 21.257, created_at: iso(11), is_auto: false },
  { id: "10", typ_javu: "Dážď", lokalita: "Žilina", okres: "Žilina", text_hlasenia: null, obrazok_url: null, author_id: null, author_name: "Rado", lat: 49.223, lon: 18.739, created_at: iso(30), is_auto: false },
] as any[];

export const demoOkresCounts: Record<string, number> = demoReports.reduce(
  (m, r) => ((m[r.okres] = (m[r.okres] ?? 0) + 1), m),
  {} as Record<string, number>,
);

export const demoGusts = [
  { id: "g1", stationId: 1, name: "Chopok", lat: 48.944, lon: 19.591, okres: "Brezno", gust: 31.2, measuredAt: iso(8) },
  { id: "g2", stationId: 2, name: "Lomnický štít", lat: 49.195, lon: 20.215, okres: "Poprad", gust: 27.4, measuredAt: iso(12) },
  { id: "g3", stationId: 3, name: "Bratislava-letisko", lat: 48.17, lon: 17.21, okres: "Bratislava II", gust: 22.6, measuredAt: iso(15) },
  { id: "g4", stationId: 4, name: "Hurbanovo", lat: 47.874, lon: 18.193, okres: "Komárno", gust: 19.8, measuredAt: iso(20) },
  { id: "g5", stationId: 5, name: "Žilina", lat: 49.223, lon: 18.739, okres: "Žilina", gust: 18.1, measuredAt: iso(25) },
  { id: "g6", stationId: 6, name: "Košice-letisko", lat: 48.663, lon: 21.241, okres: "Košice-okolie", gust: 17.2, measuredAt: iso(28) },
  { id: "g7", stationId: 7, name: "Prešov", lat: 48.998, lon: 21.239, okres: "Prešov", gust: 16.4, measuredAt: iso(33) },
  { id: "g8", stationId: 8, name: "Nitra", lat: 48.307, lon: 18.086, okres: "Nitra", gust: 15.9, measuredAt: iso(40) },
];

/** zhluky bleskov okolo troch buriek */
export function demoStrikes() {
  const centers = [
    { lat: 48.6, lon: 17.83, n: 34 },
    { lat: 48.31, lon: 18.09, n: 22 },
    { lat: 48.72, lon: 21.26, n: 15 },
  ];
  const out: { id: string; lat: number; lon: number; time: number; okres: null }[] = [];
  let i = 0;
  for (const c of centers) {
    for (let k = 0; k < c.n; k++) {
      const a = (k / c.n) * Math.PI * 2;
      const r = 0.05 + ((k * 37) % 100) / 1000;
      out.push({
        id: `d${i++}`,
        lat: c.lat + Math.sin(a) * r,
        lon: c.lon + Math.cos(a) * r * 1.4,
        time: now - (c.n - k) * 20_000,
        okres: null,
      });
    }
  }
  return out;
}

/** synteticka radarova mriezka s dvoma zrazkovymi pasmi */
export function demoPrecipGrid() {
  const cols = 260;
  const rows = 120;
  const minLat = 47.6, maxLat = 49.7, minLon = 16.7, maxLon = 22.6;
  const levels = new Uint8Array(cols * rows);
  const blobs = [
    { lat: 48.62, lon: 17.85, r: 0.35, peak: 5 },
    { lat: 48.35, lon: 18.3, r: 0.45, peak: 4 },
    { lat: 48.9, lon: 19.4, r: 0.4, peak: 3 },
    { lat: 49.1, lon: 20.6, r: 0.3, peak: 2 },
  ];
  const latOf = (row: number) => maxLat - ((row + 0.5) / rows) * (maxLat - minLat);
  const lonOf = (col: number) => minLon + ((col + 0.5) / cols) * (maxLon - minLon);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const la = latOf(r), lo = lonOf(c);
      let best = 0;
      for (const b of blobs) {
        const d = Math.hypot((la - b.lat) * 1.5, lo - b.lon);
        if (d < b.r) {
          const v = Math.ceil(b.peak * (1 - d / b.r));
          if (v > best) best = v;
        }
      }
      levels[r * cols + c] = best;
    }
  }
  return { levels, cols, rows, latOf, lonOf, time: now - 4 * 60_000 };
}
