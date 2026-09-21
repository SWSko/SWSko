import { useState } from "react";
import { DownloadIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { SoundingResult } from "@/lib/sounding.functions";
import type { SoundingSummary } from "@/lib/sounding-analysis";
import { buildSoundingInterpretation } from "@/lib/sounding-analysis";
import { downloadBlob } from "@/lib/social-image";

function wrappedLines(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

export default function SoundingImageExport({ data, comparisons }: { data: SoundingResult; comparisons: SoundingSummary[] }) {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const chart = document.querySelector<HTMLCanvasElement>("canvas[data-sounding-chart]");
      const hodograph = document.querySelector<HTMLCanvasElement>("canvas[data-sounding-hodograph]");
      if (!chart || !hodograph) throw new Error("Diagram ešte nie je pripravený.");
      const canvas = document.createElement("canvas");
      canvas.width = 1800;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#10243e";
      ctx.fillRect(0, 0, canvas.width, 92);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 30px system-ui, sans-serif";
      ctx.fillText("SEVERE WEATHER SLOVAKIA", 56, 57);
      ctx.fillStyle = "#111827";
      ctx.font = "700 28px system-ui, sans-serif";
      ctx.fillText(`${data.stationTitle || data.stationId} · ${String(data.hour).padStart(2, "0")} UTC · ${data.day}`, 56, 137);
      ctx.drawImage(chart, 52, 170, 1210, 825);
      ctx.drawImage(hodograph, 1320, 180, 410, 410);

      const { paragraphs } = buildSoundingInterpretation(data, comparisons);
      ctx.font = "700 23px system-ui, sans-serif";
      ctx.fillText("VYHODNOTENIE MERANIA", 1320, 640);
      ctx.font = "18px system-ui, sans-serif";
      let y = 680;
      for (const paragraph of paragraphs.slice(0, 4)) {
        for (const line of wrappedLines(ctx, paragraph, 420)) {
          ctx.fillText(line, 1320, y);
          y += 26;
        }
        y += 12;
      }
      ctx.strokeStyle = "#d1d5db";
      ctx.beginPath();
      ctx.moveTo(52, 1040);
      ctx.lineTo(1748, 1040);
      ctx.stroke();
      ctx.fillStyle = "#475569";
      ctx.font = "17px system-ui, sans-serif";
      let footerY = 1080;
      for (const line of wrappedLines(ctx, paragraphs[4] ?? "", 1640)) {
        ctx.fillText(line, 56, footerY);
        footerY += 25;
      }
      ctx.fillText("Zdroj: University of Wyoming — Upper Air Soundings (BUFR)", 56, 1295);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Export zlyhal.")), "image/png"));
      downloadBlob(blob, `sws-aerologia-${data.stationId}-${data.day}-${String(data.hour).padStart(2, "0")}z.png`);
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