import { isUnverifiedTemp } from "@/lib/temp-quality";
import { logError } from "@/lib/log-error";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, CircleMarker, Popup, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import type { FeatureCollection } from "geojson";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import { renderTempWindowImage, type RenderTempWindowInput } from "@/lib/temp-window-image";
import { renderTempWindowStoryImage } from "@/lib/temp-window-image-story";
import { useIsStaff } from "@/hooks/useIsStaff";
import {
  getStationDayExtremes,
  listStationExtremeDays,
  type StationDayExtreme,
} from "@/lib/observations.functions";
import { useT } from "@/i18n";
import { fmt1, fmtC } from "@/lib/format-num";
import { refitOnRotate } from "@/lib/map-rotate";

/** Farba podľa teploty — zhodná so škálou v exportovaných obrázkoch. */
function tempColor(t: number): string {
  if (t <= -10) return "#818cf8";
  if (t <= 0) return "#38bdf8";
  if (t <= 10) return "#22d3ee";
  if (t <= 18) return "#34d399";
  if (t <= 25) return "#fbbf24";
  if (t <= 32) return "#fb923c";
  return "#ef4444";
}

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    const fit = () => map.fitBounds(bounds, { padding: [8, 8], animate: false });
    fit();
    map.setMaxBounds(bounds.pad(0.12));
    return refitOnRotate(map, fit);
  }, [data, map]);
  return null;
}

function dayLabel(iso: string, locale = "sk-SK"): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).format(new Date(`${iso}T12:00:00Z`));
}

function timeLabel(iso: string | null, locale = "sk-SK"): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  }).format(new Date(iso));
}

export default function StationDayExtremesMap() {
  const t = useT();
  const fetchDays = useServerFn(listStationExtremeDays);
  const fetchDay = useServerFn(getStationDayExtremes);
  const { isAdmin } = useIsStaff();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [day, setDay] = useState<string>("");
  const [mode, setMode] = useState<"max" | "min">("max");
  const [exportBusy, setExportBusy] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [exportInput, setExportInput] = useState<RenderTempWindowInput | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (alive) setGeo(d);
      })
      .catch(logError("StationDayExtremesMap"));
    return () => {
      alive = false;
    };
  }, []);

  const { data: days } = useQuery({
    queryKey: ["station-extreme-days"],
    queryFn: () => fetchDays(),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!day && days?.length) setDay(days[0]!);
  }, [days, day]);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["station-day-extremes", day],
    queryFn: () => fetchDay({ data: { day } }),
    enabled: Boolean(day),
    staleTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });

  const stations: StationDayExtreme[] = useMemo(() => rows ?? [], [rows]);
  const withCoords = useMemo(
    () =>
      stations.filter(
        (s) => s.lat != null && s.lon != null && (mode === "max" ? s.maxTemp : s.minTemp) != null,
      ),
    [stations, mode],
  );
  const sorted = useMemo(
    () =>
      [...stations].sort((a, b) =>
        mode === "max"
          ? (b.maxTemp ?? -99) - (a.maxTemp ?? -99)
          : (a.minTemp ?? 99) - (b.minTemp ?? 99),
      ),
    [stations, mode],
  );

  const idx = days?.indexOf(day) ?? -1;
  const goto = (delta: number) => {
    if (!days || idx < 0) return;
    const next = days[idx + delta];
    if (next) setDay(next);
  };

  const exportImage = async () => {
    setExportBusy(true);
    try {
      const list = stations
        .filter((s) => (mode === "max" ? s.maxTemp : s.minTemp) != null)
        .map((s) => ({
          id: String(s.stationId),
          name: s.name,
          lat: s.lat,
          lon: s.lon,
          temp: (mode === "max" ? s.maxTemp : s.minTemp) as number,
          time: (mode === "max" ? s.maxTime : s.minTime) ?? `${day}T12:00:00+02:00`,
        }));
      if (!list.length) {
        toast.error(t("map.stationExtremes.noDataForDay"));
        return;
      }
      const input: RenderTempWindowInput = {
        mode: mode === "max" ? "day" : "night",
        from: `${day}T00:00:00+02:00`,
        to: `${day}T23:59:00+02:00`,
        stations: list,
        title: mode === "max" ? "Denné maximá" : "Denné minimá",
        header: "Teplota vzduchu cez deň",
        coldestLabel: mode === "max" ? "Najnižšie denné maximum" : "Najchladnejšie počas dňa",
        warmestLabel: mode === "max" ? "Najvyššia denná teplota" : "Najteplejšie počas dňa",
      };
      setExportInput(input);
      setPreview(await renderTempWindowImage(input));
      setExportOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("map.stationExtremes.imageCreateFailed"));
    } finally {
      setExportBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={t("map.stationExtremes.prevDay")}
            onClick={() => goto(1)}
            disabled={!days || idx < 0 || idx >= days.length - 1}
            className="rounded-md border border-border bg-card/60 p-2 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <select
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="rounded-md border border-border bg-card/60 px-3 py-2 text-sm"
          >
            {(days ?? []).map((d) => (
              <option key={d} value={d}>
                {dayLabel(d)}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={t("map.stationExtremes.nextDay")}
            onClick={() => goto(-1)}
            disabled={!days || idx <= 0}
            className="rounded-md border border-border bg-card/60 p-2 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-card/60 p-1">
          {(
            [
              ["max", t("map.stationExtremes.dailyMax")],
              ["min", t("map.stationExtremes.dailyMin")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {isAdmin ? (
          <Button
            variant="outline"
            size="sm"
            disabled={exportBusy || !stations.length}
            onClick={() => void exportImage()}
          >
            {exportBusy ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ImageDown className="mr-2 h-4 w-4" />
            )}
            {t("map.stationExtremes.downloadImage")}
          </Button>
        ) : null}
      </div>

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {mode === "max"
                ? t("map.stationExtremes.dailyMaxima")
                : t("map.stationExtremes.dailyMinima")}{" "}
              — {dayLabel(day)}
            </DialogTitle>
            <DialogDescription>{t("map.stationExtremes.previewDescription")}</DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt={t("map.stationExtremes.previewAlt")}
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setExportOpen(false)}>
              {t("common.close")}
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={`sws-${mode === "max" ? "denne-maxima" : "denne-minima"}-${day}.png`}
              renderStory={exportInput ? () => renderTempWindowStoryImage(exportInput) : undefined}
            />
          </div>
        </DialogContent>
      </Dialog>

      <div className="relative w-full overflow-hidden rounded-xl aspect-[2/1]">
        {geo ? (
          <MapContainer
            center={[48.7, 19.5]}
            zoom={7}
            scrollWheelZoom
            style={{ height: "100%", width: "100%", background: "transparent" }}
          >
            <NeighborBackdrop />
            <FitToBounds data={geo} />
            <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />
            {withCoords.map((s) => {
              const temp = (mode === "max" ? s.maxTemp : s.minTemp) as number;
              const time = mode === "max" ? s.maxTime : s.minTime;
              return (
                <CircleMarker
                  key={s.stationId}
                  center={[s.lat as number, s.lon as number]}
                  radius={0}
                  pathOptions={{
                    opacity: 0,
                    fillOpacity: 0,
                    weight: 0,
                  }}
                >
                  <Tooltip direction="center" offset={[0, 0]} permanent className="sws-temp-label">
                    <span style={{ color: tempColor(temp), fontWeight: 800 }}>{fmt1(temp)}°</span>
                  </Tooltip>
                  <Popup>
                    <strong>{s.name}</strong>
                    <br />
                    {mode === "max"
                      ? t("map.stationExtremes.dailyMax")
                      : t("map.stationExtremes.dailyMin")}
                    : {fmtC(temp)} · {timeLabel(time)}
                  </Popup>
                </CircleMarker>
              );
            })}
            <MapFullscreen />
          </MapContainer>
        ) : (
          <div className="flex aspect-[2/1] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />{" "}
          {t("map.stationExtremes.loadingMeasurements")}
        </div>
      ) : !stations.length ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {t("map.stationExtremes.noProcessedMeasurements")}
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card/60">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">
                  {t("map.stationExtremes.station")}
                </th>
                <th className="px-3 py-2 text-left font-medium">
                  {t("map.stationExtremes.maximum")}
                </th>
                <th className="px-3 py-2 text-left font-medium">
                  {t("map.stationExtremes.minimum")}
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
                <tr key={s.stationId} className="border-t border-border/60">
                  <td className="px-3 py-2 font-medium">{s.name}</td>
                  <td className="px-3 py-2">
                    {s.maxTemp != null ? (
                      <>
                        <span className="font-semibold" style={{ color: tempColor(s.maxTemp) }}>
                          {fmtC(s.maxTemp)}
                        </span>{" "}
                        {isUnverifiedTemp(s.maxTemp) ? (
                          <span className="text-amber-500">{t("map.station.unverified")} </span>
                        ) : null}
                        <span className="text-muted-foreground">{timeLabel(s.maxTime)}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {s.minTemp != null ? (
                      <>
                        <span className="font-semibold" style={{ color: tempColor(s.minTemp) }}>
                          {fmtC(s.minTemp)}
                        </span>{" "}
                        {isUnverifiedTemp(s.minTemp) ? (
                          <span className="text-amber-500">{t("map.station.unverified")} </span>
                        ) : null}
                        <span className="text-muted-foreground">{timeLabel(s.minTime)}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
