import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleMarker, GeoJSON, MapContainer, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { Activity, ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CountryCode } from "@/lib/countries";
import {
  fetchQuakes,
  fmtMag,
  placeQuakes,
  QUAKE_COUNTRIES,
  QUAKE_LEGEND,
  QUAKE_MIN_MAGS,
  QUAKE_PERIODS,
  quakeColor,
  quakeCountryFeatures,
  quakePlace,
  quakeRadius,
  type Obec,
  type PlacedQuake,
} from "@/lib/earthquakes";
import { fmtQuakeTime, quakeImageFilename, renderQuakeImage } from "@/lib/earthquake-image";
import { refitOnRotate } from "@/lib/map-rotate";

type Area = CountryCode | "all";
const AREAS: Array<{ id: Area; label: string }> = [
  { id: "all", label: "Všetky" },
  { id: "SK", label: "Slovensko" },
  { id: "CZ", label: "Česko" },
  { id: "AT", label: "Rakúsko" },
  { id: "PL", label: "Poľsko" },
  { id: "HU", label: "Maďarsko" },
];
const LIST_STEP = 30;

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function FitTo({ features }: { features: Feature[] }) {
  const map = useMap();
  useEffect(() => {
    if (!features.length) return;
    const b = L.geoJSON({ type: "FeatureCollection", features } as FeatureCollection).getBounds();
    const fit = () => map.fitBounds(b, { padding: [12, 12], animate: false });
    fit();
    return refitOnRotate(map, fit);
  }, [features, map]);
  return null;
}

let obceCache: Promise<Obec[]> | null = null;
const loadObce = () =>
  (obceCache ??= fetch("/data/sk-obce.json")
    .then((r) => r.json() as Promise<Obec[]>)
    .catch(() => {
      obceCache = null;
      return [];
    }));

/** Mapa a zoznam zemetrasení v SR, CZ, AT, PL a HU (EMSC). */
export default function EarthquakeMap() {
  const [days, setDays] = useState<number>(30);
  const [minMag, setMinMag] = useState<number>(0);
  const [area, setArea] = useState<Area>("all");
  const [shown, setShown] = useState(LIST_STEP);

  const geoQ = useQuery({
    queryKey: ["eu-countries-geo"],
    queryFn: () =>
      fetch("/data/eu-countries.geojson").then((r) => r.json() as Promise<FeatureCollection>),
    staleTime: Infinity,
  });
  const quakesQ = useQuery({
    queryKey: ["quakes", days],
    // priamo z prehliadača (EMSC povoľuje CORS) – server nezaťažujeme
    queryFn: () => fetchQuakes(days),
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
  const obceQ = useQuery({ queryKey: ["sk-obce"], queryFn: loadObce, staleTime: Infinity });

  const countries = useMemo(() => (geoQ.data ? quakeCountryFeatures(geoQ.data) : []), [geoQ.data]);
  const placed = useMemo(
    () => (quakesQ.data && countries.length ? placeQuakes(quakesQ.data, countries) : []),
    [quakesQ.data, countries],
  );
  const quakes = useMemo(
    () =>
      placed.filter(
        (q) =>
          q.mag >= minMag &&
          (area === "all" || q.country === area || (!q.country && q.near === area)),
      ),
    [placed, minMag, area],
  );
  const focus = useMemo(
    () => countries.filter((c) => area === "all" || c.code === area).map((c) => c.f),
    [countries, area],
  );
  useEffect(() => setShown(LIST_STEP), [days, minMag, area]);

  const obce = obceQ.data ?? null;
  const place = (q: PlacedQuake) => quakePlace(q, obce);
  const strongest = quakes.reduce<PlacedQuake | null>(
    (b, q) => (!b || q.mag > b.mag ? q : b),
    null,
  );
  const felt = quakes.filter((q) => q.felt).length;
  const periodLabel = days === 365 ? "posledný rok" : `posledných ${days} dní`;
  const now = Date.now();

  const styleFor = (f?: Feature) => {
    const name = (f?.properties as { name?: string } | undefined)?.name;
    const inFocus = focus.some((x) => (x.properties as { name?: string } | null)?.name === name);
    return inFocus
      ? { color: "#64748b", weight: 1.2, fillColor: "#1e293b", fillOpacity: 0.55 }
      : { color: "#334155", weight: 0.8, fillColor: "#0f172a", fillOpacity: 0.25 };
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Obdobie" className="flex flex-wrap gap-1.5">
          {QUAKE_PERIODS.map((p) => (
            <Chip key={p.days} active={days === p.days} onClick={() => setDays(p.days)}>
              {p.label}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="Najmenšia magnitúda" className="flex flex-wrap gap-1.5">
          {QUAKE_MIN_MAGS.map((m) => (
            <Chip key={m} active={minMag === m} onClick={() => setMinMag(m)}>
              {m === 0 ? "všetky" : `M ${m}+`}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="Krajina" className="flex flex-wrap gap-1.5">
          {AREAS.map((a) => (
            <Chip key={a.id} active={area === a.id} onClick={() => setArea(a.id)}>
              {a.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium">
          <Activity className="h-3.5 w-3.5 text-orange-400" />
          {quakesQ.isLoading
            ? "Načítavam…"
            : `${quakes.length} otrasov za ${days === 365 ? "rok" : `${days} dní`}`}
        </span>
        {strongest ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium">
            najsilnejší M {fmtMag(strongest.mag)} – {place(strongest)},{" "}
            {fmtQuakeTime(strongest.time)}
          </span>
        ) : null}
        {felt ? (
          <span className="rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium">
            pocítené: {felt}
          </span>
        ) : null}
        <span className="ml-auto">
          <QuakeImageExport
            geo={geoQ.data ? { type: "FeatureCollection", features: focus } : null}
            area={area}
            days={days}
            periodLabel={periodLabel}
            minMag={minMag}
            quakes={quakes}
            place={place}
          />
        </span>
      </div>

      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl sm:aspect-[3/2]">
        <MapContainer
          center={[49.5, 16.5]}
          zoom={5}
          style={{ height: "100%", width: "100%", background: "transparent" }}
          attributionControl={false}
          scrollWheelZoom
          zoomSnap={0.25}
          preferCanvas
        >
          <NeighborBackdrop home={null} />
          {geoQ.data ? (
            <>
              <FitTo features={focus} />
              <GeoJSON key={area} data={geoQ.data} style={styleFor as never} />
            </>
          ) : null}
          {[...quakes].reverse().map((q) => {
            const color = quakeColor(q.mag);
            const fresh = now - q.time < 86_400_000;
            return (
              <CircleMarker
                key={q.id}
                center={[q.lat, q.lon]}
                radius={quakeRadius(q.mag)}
                pathOptions={{
                  color: fresh ? "#ffffff" : color,
                  weight: fresh ? 2.5 : 1,
                  fillColor: color,
                  fillOpacity: 0.55,
                }}
              >
                <Tooltip>
                  <strong>M {fmtMag(q.mag)}</strong> · {place(q)}
                  <br />
                  {fmtQuakeTime(q.time)} · hĺbka {Math.round(q.depth)} km
                  {q.felt ? " · pocítené" : ""}
                </Tooltip>
              </CircleMarker>
            );
          })}
          <MapFullscreen />
        </MapContainer>
        {quakesQ.isError ? (
          <div className="absolute inset-x-0 top-3 mx-auto w-fit rounded-lg bg-card/90 px-3 py-2 text-sm">
            Katalóg zemetrasení momentálne neodpovedá.
          </div>
        ) : null}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>Magnitúda:</span>
        {QUAKE_LEGEND.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
            {l.label}
          </span>
        ))}
        <span>· biely okraj = posledných 24 h</span>
      </div>

      <div className="mt-5 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-card/80 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Čas</th>
              <th className="px-3 py-2">Mag.</th>
              <th className="px-3 py-2">Miesto</th>
              <th className="px-3 py-2 text-right">Hĺbka</th>
            </tr>
          </thead>
          <tbody>
            {quakes.slice(0, shown).map((q) => (
              <tr key={q.id} className="border-t border-border/60">
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">{fmtQuakeTime(q.time)}</td>
                <td className="px-3 py-2">
                  <span
                    className="inline-block min-w-[3rem] rounded-md px-1.5 py-0.5 text-center text-xs font-bold text-black"
                    style={{ background: quakeColor(q.mag) }}
                  >
                    {fmtMag(q.mag)}
                  </span>
                </td>
                <td className="px-3 py-2">
                  {place(q)}
                  {q.felt ? <span className="ml-1.5 text-xs text-orange-300">pocítené</span> : null}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{Math.round(q.depth)} km</td>
              </tr>
            ))}
            {!quakes.length && !quakesQ.isLoading ? (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                  Za zvolené obdobie nie je zaznamenaný žiadny otras.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {quakes.length > shown ? (
        <div className="mt-3 flex justify-center">
          <Button variant="outline" size="sm" onClick={() => setShown((s) => s + LIST_STEP * 2)}>
            Zobraziť ďalšie ({quakes.length - shown})
          </Button>
        </div>
      ) : null}
    </>
  );
}

function QuakeImageExport({
  geo,
  area,
  days,
  periodLabel,
  minMag,
  quakes,
  place,
}: {
  geo: FeatureCollection | null;
  area: Area;
  days: number;
  periodLabel: string;
  minMag: number;
  quakes: PlacedQuake[];
  place: (q: PlacedQuake) => string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const input = geo
    ? {
        geo,
        areaLabel: area === "all" ? "stredná Európa" : QUAKE_COUNTRIES[area].label,
        periodLabel: periodLabel.replace(/^p/, "P"),
        minMag,
        quakes,
        place,
      }
    : null;
  const [shot, setShot] = useState(input);

  const generate = async () => {
    if (!input) return;
    setBusy(true);
    try {
      setPreview(await renderQuakeImage(input, "fb"));
      setShot(input);
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" disabled={busy || !input} onClick={() => void generate()}>
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Stiahnuť obrázok
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Zemetrasenia ako obrázok</DialogTitle>
            <DialogDescription>
              Náhľad grafiky so zvolenými filtrami. Stiahnuť môžete vo formáte pre Facebook (1200 ×
              1200) alebo pre Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={quakeImageFilename(area, days)}
              renderStory={shot ? () => renderQuakeImage(shot, "story") : undefined}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
