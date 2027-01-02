import { logError } from "@/lib/log-error";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import type { Feature, FeatureCollection } from "geojson";
import { CloudRain, Loader2, RefreshCw, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { featureContains } from "@/lib/geo-utils";
import {
  fetchPrecipGrid,
  PRECIP_LEVELS,
  type PrecipGrid,
  type PrecipClassifyOptions,
} from "@/lib/precip-field";
import { analyzePrecip, type PrecipAnalysis } from "@/lib/precip-cells";
import {
  MIN_CELLS,
  MIN_AREA_KM2,
  MIN_AREA_STRONG_KM2,
  LEVEL_MIN_CELLS,
} from "@/lib/precip-clusters";
import {
  DEFAULT_RADAR_TUNING,
  loadRadarTuning,
  saveRadarTuning,
  type RadarTuningConfig,
} from "@/lib/radar-tuning";

type Indexed = { feature: Feature; name: string; bbox: [number, number, number, number] };

function buildDistrictIndex(geo: FeatureCollection): Indexed[] {
  return geo.features.map((feature) => {
    const b = L.geoJSON(feature).getBounds();
    return {
      feature,
      name: (feature.properties as { name?: string } | undefined)?.name ?? "",
      bbox: [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()] as [
        number,
        number,
        number,
        number,
      ],
    };
  });
}

function resolveOkres(index: Indexed[], lat: number, lon: number): string | null {
  for (const it of index) {
    if (lat < it.bbox[0] || lat > it.bbox[2] || lon < it.bbox[1] || lon > it.bbox[3]) continue;
    if (featureContains(it.feature, lon, lat)) return it.name || null;
  }
  return null;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const v = hex.replace("#", "");
  return {
    r: Number.parseInt(v.substring(0, 2), 16),
    g: Number.parseInt(v.substring(2, 4), 16),
    b: Number.parseInt(v.substring(4, 6), 16),
  };
}

function drawGrid(canvas: HTMLCanvasElement, grid: PrecipGrid) {
  const { cols, rows, levels } = grid;
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const img = ctx.createImageData(cols, rows);
  const data = img.data;
  const c1 = hexToRgb(PRECIP_LEVELS[1].color);
  const c2 = hexToRgb(PRECIP_LEVELS[2].color);

  for (let i = 0; i < levels.length; i++) {
    const v = levels[i];
    const c = v === 2 ? c2 : v === 1 ? c1 : { r: 0, g: 0, b: 0 };
    data[i * 4] = c.r;
    data[i * 4 + 1] = c.g;
    data[i * 4 + 2] = c.b;
    data[i * 4 + 3] = v ? 180 : 0;
  }
  ctx.putImageData(img, 0, 0);
}

function setNested(obj: RadarTuningConfig, path: string, value: number): RadarTuningConfig {
  const next = JSON.parse(JSON.stringify(obj)) as RadarTuningConfig;
  const parts = path.split(".");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let cur: any = next;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]]) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
  return next;
}

function getNested(obj: RadarTuningConfig, path: string, fallback: number): number {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let cur: any = obj;
  for (const part of path.split(".")) {
    if (cur == null || typeof cur !== "object") return fallback;
    cur = cur[part];
  }
  return typeof cur === "number" ? cur : fallback;
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">{label}</Label>
        <span className="text-xs tabular-nums text-muted-foreground">{value}</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
      />
    </div>
  );
}

export default function RadarTuningPanel() {
  const [config, setConfig] = useState<RadarTuningConfig>(DEFAULT_RADAR_TUNING);
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [grid, setGrid] = useState<PrecipGrid | null>(null);
  const [analysis, setAnalysis] = useState<PrecipAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setConfig(loadRadarTuning());
  }, []);

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(logError("RadarTuningPanel"));
    return () => {
      cancel = true;
    };
  }, []);

  const index = useMemo(() => (geo ? buildDistrictIndex(geo) : []), [geo]);

  const run = useCallback(async () => {
    if (!index.length) return;
    setLoading(true);
    setFailed(false);
    try {
      const g = await fetchPrecipGrid(undefined, config.classify);
      if (!g) {
        setGrid(null);
        setAnalysis(null);
        setFailed(true);
        return;
      }
      const a = analyzePrecip(g, (lat, lon) => resolveOkres(index, lat, lon), config.cluster);
      setGrid(g);
      setAnalysis(a);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [config, index]);

  useEffect(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      void run();
    }, 400);
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, [run]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !grid) return;
    drawGrid(canvas, grid);
  }, [grid]);

  const handleChange = (path: string, value: number) => {
    setConfig((prev) => setNested(prev, path, value));
  };

  const handleSave = () => {
    saveRadarTuning(config);
  };

  const handleReset = () => {
    setConfig(DEFAULT_RADAR_TUNING);
  };

  const defaults = DEFAULT_RADAR_TUNING;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={run} disabled={loading}>
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Obnoviť snímku
        </Button>
        <Button variant="default" size="sm" onClick={handleSave}>
          <Save className="mr-2 h-4 w-4" />
          Uložiť nastavenia
        </Button>
        <Button variant="ghost" size="sm" onClick={handleReset}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Predvolené
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr,360px]">
        {/* náhľad */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Náhľad klasifikovanej mriežky</h3>
            <span className="text-xs text-muted-foreground">
              {grid ? `${grid.cols} × ${grid.rows} buniek` : "—"}
            </span>
          </div>
          <div className="relative overflow-hidden rounded-lg border border-border bg-black/60">
            <canvas ref={canvasRef} className="w-full" style={{ imageRendering: "pixelated" }} />
            {!grid && !loading && (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
                Klikni „Obnoviť snímku“
              </div>
            )}
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
              </div>
            )}
            {failed && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm text-red-300">
                Nepodarilo sa načítať radarovú snímku.
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#38bdf8]" />
              Dážď
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#f43f5e]" />
              Silný dážď
            </span>
            <span className="ml-auto">
              {analysis ? (
                <>
                  {analysis.cells.length} zhlukov · {analysis.okresy.length} okresov ·{" "}
                  {analysis.coveragePct}% pokrytia
                </>
              ) : (
                "—"
              )}
            </span>
          </div>
        </div>

        {/* ovládanie */}
        <div className="space-y-5 rounded-lg border border-border bg-card/40 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Prahy klasifikácie pixelov</h3>
            <CloudRain className="h-4 w-4 text-sky-400" />
          </div>

          <SliderField
            label="Minimálna jasovosť (intensityMin)"
            value={getNested(
              config,
              "classify.intensityMin",
              defaults.classify?.intensityMin ?? 80,
            )}
            min={50}
            max={140}
            step={5}
            onChange={(v) => handleChange("classify.intensityMin", v)}
          />
          <SliderField
            label="Minimálna saturácia (saturationMin)"
            value={getNested(
              config,
              "classify.saturationMin",
              defaults.classify?.saturationMin ?? 60,
            )}
            min={20}
            max={100}
            step={5}
            onChange={(v) => handleChange("classify.saturationMin", v)}
          />
          <SliderField
            label="Prah sýtej červenej (rMin)"
            value={getNested(
              config,
              "classify.heavyRed.rMin",
              (defaults.classify as PrecipClassifyOptions | undefined)?.heavyRed?.rMin ?? 210,
            )}
            min={150}
            max={255}
            step={5}
            onChange={(v) => handleChange("classify.heavyRed.rMin", v)}
          />
          <SliderField
            label="Odstup zelenej vo fialovej (gDelta)"
            value={getNested(
              config,
              "classify.heavyPurple.gDelta",
              (defaults.classify as PrecipClassifyOptions | undefined)?.heavyPurple?.gDelta ?? 60,
            )}
            min={20}
            max={100}
            step={5}
            onChange={(v) => handleChange("classify.heavyPurple.gDelta", v)}
          />

          <div className="flex items-center justify-between pt-2">
            <h3 className="text-sm font-semibold">Prahy zhlukovania</h3>
          </div>

          <SliderField
            label="Minimálny počet susedov (erózia)"
            value={getNested(
              config,
              "cluster.erodeMinNeighbors",
              defaults.cluster?.erodeMinNeighbors ?? 6,
            )}
            min={0}
            max={8}
            step={1}
            onChange={(v) => handleChange("cluster.erodeMinNeighbors", v)}
          />
          <SliderField
            label="Minimálny počet buniek zhluku"
            value={getNested(config, "cluster.minCells", defaults.cluster?.minCells ?? MIN_CELLS)}
            min={10}
            max={100}
            step={5}
            onChange={(v) => handleChange("cluster.minCells", v)}
          />
          <SliderField
            label="Minimálna plocha zhluku (km²)"
            value={getNested(
              config,
              "cluster.minAreaKm2",
              defaults.cluster?.minAreaKm2 ?? MIN_AREA_KM2,
            )}
            min={100}
            max={600}
            step={25}
            onChange={(v) => handleChange("cluster.minAreaKm2", v)}
          />
          <SliderField
            label="Minimálna plocha silného dažďa (km²)"
            value={getNested(
              config,
              "cluster.minAreaStrongKm2",
              defaults.cluster?.minAreaStrongKm2 ?? MIN_AREA_STRONG_KM2,
            )}
            min={300}
            max={1200}
            step={50}
            onChange={(v) => handleChange("cluster.minAreaStrongKm2", v)}
          />
          <SliderField
            label="Minimálny počet silných buniek pre level 2"
            value={getNested(
              config,
              "cluster.levelMinCells.2",
              defaults.cluster?.levelMinCells?.[2] ?? LEVEL_MIN_CELLS[2],
            )}
            min={5}
            max={60}
            step={5}
            onChange={(v) => handleChange("cluster.levelMinCells.2", v)}
          />

          <div className="flex items-center justify-between rounded-lg border border-border/60 bg-background/60 px-3 py-2">
            <div className="space-y-0.5">
              <Label htmlFor="persistence" className="text-sm font-medium">
                Dvoj-snímková kontrola
              </Label>
              <p className="text-xs text-muted-foreground">
                Zobrazí iba zrážky, ktoré pretrvajú 10 min.
              </p>
            </div>
            <Switch
              id="persistence"
              checked={config.persistence ?? true}
              onCheckedChange={(checked) =>
                setConfig((prev) => ({ ...prev, persistence: checked }))
              }
            />
          </div>
        </div>
      </div>

      {/* tabuľka zhlukov */}
      <div>
        <h3 className="mb-2 text-sm font-semibold">Klasifikované zhluky</h3>
        {!analysis || analysis.cells.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {loading ? "Analyzujem…" : "Žiadne zhluky neprešli aktuálnymi prahmi."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Oblasť</TableHead>
                  <TableHead>Intenzita</TableHead>
                  <TableHead className="text-right">Bunky</TableHead>
                  <TableHead className="text-right">Plocha (km²)</TableHead>
                  <TableHead>Okresy</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analysis.cells.map((cell) => (
                  <TableRow key={cell.id}>
                    <TableCell className="font-medium">{cell.label}</TableCell>
                    <TableCell>
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs"
                        style={{
                          color: PRECIP_LEVELS[cell.maxLevel].color,
                          border: `1px solid ${PRECIP_LEVELS[cell.maxLevel].color}80`,
                        }}
                      >
                        {PRECIP_LEVELS[cell.maxLevel].label}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{cell.points.length}</TableCell>
                    <TableCell className="text-right tabular-nums">{cell.areaKm2}</TableCell>
                    <TableCell className="max-w-[240px] truncate text-xs">
                      {cell.okresy.join(", ")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Zmeny sa prejavia na verejnej stránke{" "}
        <a href="/zrazky" className="underline hover:text-foreground">
          /zrazky
        </a>{" "}
        po jej obnovení. Uložené prahy sú viazané na tento prehliadač (localStorage).
      </p>
    </div>
  );
}
