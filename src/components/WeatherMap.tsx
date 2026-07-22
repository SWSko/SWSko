import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, Marker, Tooltip } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";

type City = { name: string; lat: number; lon: number; priority?: number };

const CITIES: City[] = [
  { name: "Bratislava", lat: 48.148, lon: 17.107, priority: 1 },
  { name: "Trnava", lat: 48.377, lon: 17.588, priority: 2 },
  { name: "Nitra", lat: 48.308, lon: 18.087, priority: 1 },
  { name: "Nové Zámky", lat: 47.987, lon: 18.164, priority: 2 },
  { name: "Trenčín", lat: 48.895, lon: 18.044, priority: 1 },
  { name: "Žilina", lat: 49.223, lon: 18.740, priority: 1 },
  { name: "Martin", lat: 49.066, lon: 18.923, priority: 2 },
  { name: "Ružomberok", lat: 49.077, lon: 19.305, priority: 2 },
  { name: "Banská Bystrica", lat: 48.736, lon: 19.146, priority: 1 },
  { name: "Lučenec", lat: 48.331, lon: 19.665, priority: 2 },
  { name: "Poprad", lat: 49.056, lon: 20.298, priority: 1 },
  { name: "Prešov", lat: 48.997, lon: 21.239, priority: 1 },
  { name: "Košice", lat: 48.716, lon: 21.262, priority: 1 },
  { name: "Michalovce", lat: 48.755, lon: 21.918, priority: 2 },
];

type CityWeather = City & {
  temperature: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
};

// WMO weather interpretation: https://open-meteo.com/en/docs
function describe(code: number | null): { label: string; emoji: string } {
  if (code === null) return { label: "—", emoji: "•" };
  if (code === 0) return { label: "Jasno", emoji: "☀️" };
  if (code === 1) return { label: "Prevažne jasno", emoji: "🌤️" };
  if (code === 2) return { label: "Polooblačno", emoji: "⛅" };
  if (code === 3) return { label: "Oblačno", emoji: "☁️" };
  if (code === 45 || code === 48) return { label: "Hmla", emoji: "🌫️" };
  if (code >= 51 && code <= 57) return { label: "Mrholenie", emoji: "🌦️" };
  if (code >= 61 && code <= 67) return { label: "Dážď", emoji: "🌧️" };
  if (code >= 71 && code <= 77) return { label: "Sneženie", emoji: "🌨️" };
  if (code >= 80 && code <= 82) return { label: "Prehánky", emoji: "🌦️" };
  if (code === 85 || code === 86) return { label: "Snehové prehánky", emoji: "🌨️" };
  if (code >= 95) return { label: "Búrka", emoji: "⛈️" };
  return { label: "—", emoji: "•" };
}

function tempColor(t: number | null): string {
  if (t === null) return "#475569";
  if (t <= -10) return "#4c1d95";
  if (t <= 0) return "#1d4ed8";
  if (t <= 10) return "#0ea5e9";
  if (t <= 18) return "#10b981";
  if (t <= 25) return "#f59e0b";
  if (t <= 32) return "#ef4444";
  return "#b91c1c";
}

function makeIcon(w: CityWeather, compact: boolean): L.DivIcon {
  const { emoji } = describe(w.weatherCode);
  const color = tempColor(w.temperature);
  const temp = w.temperature === null ? "—" : `${Math.round(w.temperature)}°`;
  if (compact) {
    return L.divIcon({
      className: "sws-weather-pin",
      iconSize: [34, 22],
      iconAnchor: [17, 11],
      html: `
        <div style="
          display:flex;align-items:center;justify-content:center;
          background:rgba(11,18,32,0.94);
          border:1px solid ${color};
          color:${color};
          border-radius:9999px;
          padding:2px 5px;
          font: 700 10px/1 system-ui,-apple-system,sans-serif;
          box-shadow:0 2px 6px rgba(0,0,0,0.5);
          white-space:nowrap;
        ">${temp}</div>
      `,
    });
  }
  return L.divIcon({
    className: "sws-weather-pin",
    iconSize: [78, 40],
    iconAnchor: [39, 20],
    html: `
      <div style="
        display:flex;align-items:center;gap:4px;
        background:rgba(11,18,32,0.92);
        border:1px solid ${color};
        color:#fff;
        border-radius:9999px;
        padding:3px 8px 3px 6px;
        font: 600 12px/1 system-ui,-apple-system,sans-serif;
        box-shadow:0 2px 8px rgba(0,0,0,0.45);
        white-space:nowrap;
      ">
        <span style="font-size:14px;line-height:1">${emoji}</span>
        <span style="color:${color}">${temp}</span>
      </div>
    `,
  });
}

const SK_BOUNDS: L.LatLngBoundsExpression = [
  [47.65, 16.75],
  [49.7, 22.7],
];

export default function WeatherMap() {
  const [districts, setDistricts] = useState<FeatureCollection | null>(null);
  const [data, setData] = useState<CityWeather[]>(
    CITIES.map((c) => ({ ...c, temperature: null, weatherCode: null, cloudCover: null }))
  );
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const visible = useMemo(
    () => (isMobile ? data.filter((c) => (c.priority ?? 2) === 1) : data),
    [data, isMobile]
  );

  useEffect(() => {
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then(setDistricts)
      .catch(() => setDistricts(null));
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const lats = CITIES.map((c) => c.lat).join(",");
        const lons = CITIES.map((c) => c.lon).join(",");
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,weather_code,cloud_cover&timezone=Europe%2FBratislava`;
        const res = await fetch(url);
        if (!res.ok) return;
        const json = (await res.json()) as Array<{
          current?: { temperature_2m?: number; weather_code?: number; cloud_cover?: number };
        }>;
        const arr = Array.isArray(json) ? json : [json];
        if (cancelled) return;
        setData(
          CITIES.map((c, i) => ({
            ...c,
            temperature: arr[i]?.current?.temperature_2m ?? null,
            weatherCode: arr[i]?.current?.weather_code ?? null,
            cloudCover: arr[i]?.current?.cloud_cover ?? null,
          }))
        );
        setUpdatedAt(new Date());
      } catch {
        /* ignore */
      }
    }
    load();
    const id = window.setInterval(load, 15 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const legend = useMemo(
    () => [
      { c: "#1d4ed8", label: "≤ 0°" },
      { c: "#0ea5e9", label: "1–10°" },
      { c: "#10b981", label: "11–18°" },
      { c: "#f59e0b", label: "19–25°" },
      { c: "#ef4444", label: "26–32°" },
      { c: "#b91c1c", label: "> 32°" },
    ],
    []
  );

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-border bg-card">
        <div className="aspect-[4/5] w-full sm:aspect-[16/10]">
          <MapContainer
            bounds={SK_BOUNDS}
            style={{ height: "100%", width: "100%", background: "#0b1220" }}
            zoomControl={false}
            dragging={false}
            scrollWheelZoom={false}
            doubleClickZoom={false}
            touchZoom={false}
            boxZoom={false}
            keyboard={false}
            attributionControl={false}
          >
            {districts && (
              <GeoJSON
                data={districts}
                style={() => ({
                  color: "#ffffff",
                  weight: 0.8,
                  opacity: 0.5,
                  fillColor: "#1e293b",
                  fillOpacity: 0.55,
                })}
              />
            )}
            {visible.map((c) => (
              <Marker key={c.name} position={[c.lat, c.lon]} icon={makeIcon(c, isMobile)}>
                <Tooltip direction="top" offset={[0, -12]} opacity={1}>
                  <div style={{ fontWeight: 600 }}>{c.name}</div>
                  <div>
                    {c.temperature === null ? "—" : `${Math.round(c.temperature)} °C`}
                    {" · "}
                    {describe(c.weatherCode).label}
                  </div>
                  {c.cloudCover !== null && (
                    <div style={{ opacity: 0.75 }}>Oblačnosť: {Math.round(c.cloudCover)} %</div>
                  )}
                </Tooltip>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-foreground">Teplota:</span>
          {legend.map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: l.c }}
              />
              {l.label}
            </span>
          ))}
        </div>
        <div>
          Zdroj: Open-Meteo{updatedAt ? ` · aktualizované ${updatedAt.toLocaleTimeString("sk-SK")}` : ""}
        </div>
      </div>
    </div>
  );
}