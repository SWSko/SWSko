import { useState } from "react";
import { DownloadIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import logoAsset from "@/assets/logo.png.asset.json";
import { Button } from "@/components/ui/button";
import type { SoundingResult } from "@/lib/sounding.functions";
import type { SoundingSummary } from "@/lib/sounding-analysis";
import { summarizeSounding } from "@/lib/sounding-analysis";
import { parcelStats } from "@/lib/sounding-math";
import { downloadBlob } from "@/lib/social-image";

const COLORS = {
  background: "#070b14",
  panel: "#0f172a",
  panelBorder: "rgba(255,255,255,0.10)",
  text: "#f8fafc",
  muted: "#94a3b8",
  accent: "#5dade2",
};

type ParameterRow = [label: string, value: string];

function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = logoAsset.url;
  });
}

/** Prevedie svetlý pracovný diagram do tmavého vzhľadu zdieľaných obrázkov. */
function darkDiagram(source: HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const ctx = output.getContext("2d", { willReadFrequently: true });
  if (!ctx) return output;
  ctx.drawImage(source, 0, 0, width, height);
  const image = ctx.getImageData(0, 0, width, height);
  const pixels = image.data;
  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index] ?? 0;
    const green = pixels[index + 1] ?? 0;
    const blue = pixels[index + 2] ?? 0;
    const maximum = Math.max(red, green, blue);
    const minimum = Math.min(red, green, blue);
    const saturation = maximum - minimum;
    if (minimum > 232) {
      pixels[index] = 11;
      pixels[index + 1] = 18;
      pixels[index + 2] = 32;
    } else if (saturation < 28) {
      const value = Math.round(238 - ((red + green + blue) / 3) * 0.66);
      pixels[index] = value;
      pixels[index + 1] = Math.min(248, value + 5);
      pixels[index + 2] = Math.min(255, value + 12);
    } else {
      const boost = maximum < 150 ? 1.45 : 1.08;
      pixels[index] = Math.min(255, Math.round(red * boost));
      pixels[index + 1] = Math.min(255, Math.round(green * boost));
      pixels[index + 2] = Math.min(255, Math.round(blue * boost));
    }
  }
  ctx.putImageData(image, 0, 0);
  return output;
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 14);
  ctx.fill();
  ctx.stroke();
}

function drawSection(
  ctx: CanvasRenderingContext2D,
  heading: string,
  rows: ParameterRow[],
  x: number,
  y: number,
  width: number,
): number {
  ctx.fillStyle = COLORS.accent;
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillText(heading.toUpperCase(), x, y);
  let rowY = y + 30;
  for (const [label, value] of rows) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = "16px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, x, rowY);
    ctx.fillStyle = COLORS.text;
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(value, x + width, rowY);
    ctx.textAlign = "left";
    rowY += 25;
  }
  return rowY + 18;
}

function formatIndex(value: number, unit: string): string {
  const formatted = Number.isInteger(value) ? String(value) : value.toFixed(1);
  const units: Record<string, string> = {
    degree_Celsius: "°C",
    delta_degree_Celsius: "°C",
    degrees_north: "°",
    meter: "m",
    meters: "m",
    millibar: "hPa",
    joules_per_kilogram: "J/kg",
  };
  return unit ? `${formatted} ${units[unit] ?? unit.replaceAll("_", " ")}` : formatted;
}

export default function SoundingImageExport({
  data,
}: {
  data: SoundingResult;
  comparisons: SoundingSummary[];
}) {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const chart = document.querySelector<HTMLCanvasElement>("canvas[data-sounding-chart]");
      const hodograph = document.querySelector<HTMLCanvasElement>(
        "canvas[data-sounding-hodograph]",
      );
      if (!chart || !hodograph) throw new Error("Diagram ešte nie je pripravený.");

      const canvas = document.createElement("canvas");
      canvas.width = 1800;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");

      ctx.fillStyle = COLORS.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const glow = ctx.createRadialGradient(1420, 120, 0, 1420, 120, 900);
      glow.addColorStop(0, "rgba(56,189,248,0.14)");
      glow.addColorStop(1, "rgba(7,11,20,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const logo = await loadLogo();
      if (logo) ctx.drawImage(logo, 48, 34, 72, 72);
      ctx.fillStyle = COLORS.text;
      ctx.font = "700 28px system-ui, sans-serif";
      ctx.fillText("SEVERE WEATHER SLOVAKIA", 136, 66);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "17px system-ui, sans-serif";
      ctx.fillText("AEROLOGICKÉ MERANIE", 136, 92);

      ctx.fillStyle = COLORS.text;
      ctx.font = "700 29px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(data.stationTitle || data.stationId, 1748, 59);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "18px system-ui, sans-serif";
      ctx.fillText(`${data.day} · ${String(data.hour).padStart(2, "0")} UTC`, 1748, 88);
      ctx.textAlign = "left";

      panel(ctx, 48, 132, 1232, 1138);
      panel(ctx, 1304, 132, 448, 448);
      panel(ctx, 1304, 604, 448, 666);
      const darkChart = darkDiagram(chart, 1200, 1104);
      const darkHodograph = darkDiagram(hodograph, 416, 416);
      ctx.drawImage(darkChart, 64, 148);
      ctx.drawImage(darkHodograph, 1320, 148);

      const summary = summarizeSounding(data);
      const stats = parcelStats(data.levels);
      const thermodynamics: ParameterRow[] = [
        ["CAPE", summary.cape == null ? "—" : `${summary.cape} J/kg`],
        ["CIN", summary.cin == null ? "—" : `${summary.cin} J/kg`],
        ["LCL", stats == null ? "—" : `${Math.round(stats.lclP)} hPa`],
        ["LFC", stats?.lfcP == null ? "—" : `${Math.round(stats.lfcP)} hPa`],
        ["EL", stats?.elP == null ? "—" : `${Math.round(stats.elP)} hPa`],
      ];
      const wind: ParameterRow[] = [
        ["Strih 0–1 km", summary.shear1 == null ? "—" : `${summary.shear1.toFixed(1)} m/s`],
        ["Strih 0–6 km", summary.shear6 == null ? "—" : `${summary.shear6.toFixed(1)} m/s`],
      ];
      let y = drawSection(ctx, "Termodynamika", thermodynamics, 1330, 642, 396);
      y = drawSection(ctx, "Vietor a hodograf", wind, 1330, y, 396);

      const availableHeight = 1218 - y;
      const indexLimit = Math.max(0, Math.floor((availableHeight - 48) / 25));
      const indices: ParameterRow[] = data.indices
        .filter((item) => !/^Station (Latitude|Longitude|Elevation)$/i.test(item.label))
        .slice(0, indexLimit)
        .map((item) => [item.label || item.code, formatIndex(item.value, item.unit)]);
      if (indices.length) drawSection(ctx, "Indexy sondáže", indices, 1330, y, 396);

      ctx.strokeStyle = COLORS.panelBorder;
      ctx.beginPath();
      ctx.moveTo(48, 1300);
      ctx.lineTo(1752, 1300);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText("Zdroj dát: University of Wyoming — Upper Air Soundings (BUFR)", 48, 1328);
      ctx.textAlign = "right";
      ctx.fillText("swsko.sk", 1752, 1328);
      ctx.textAlign = "left";

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (value) => (value ? resolve(value) : reject(new Error("Export zlyhal."))),
          "image/png",
        ),
      );
      downloadBlob(
        blob,
        `sws-aerologia-${data.stationId}-${data.day}-${String(data.hour).padStart(2, "0")}z.png`,
      );
      toast.success("Obrázok bol stiahnutý.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={() => void download()}>
      {busy ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />}
      Stiahnuť obrázok
    </Button>
  );
}
