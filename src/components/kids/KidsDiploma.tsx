import { useState } from "react";
import { Award, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveKidName, useKidsProgress } from "@/lib/kids-progress";

const W = 1600;
const H = 1130;

async function drawDiploma(name: string, line: string): Promise<HTMLCanvasElement> {
  await document.fonts?.load?.("800 60px 'Baloo 2'").catch(() => undefined);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#e8f4ff");
  bg.addColorStop(1, "#fff6dc");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // farebný rám ako dúha
  const colors = ["#e5487d", "#f2791c", "#e0a800", "#14a37f", "#2f80ed", "#7b4fd6"];
  colors.forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 10;
    const m = 30 + i * 12;
    ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#1f2a44";
  ctx.font = "120px sans-serif";
  ctx.fillText("🏅", W / 2, 260);

  const display = "'Baloo 2', Inter, Arial, sans-serif";
  ctx.font = `800 110px ${display}`;
  ctx.fillText("DIPLOM", W / 2, 400);

  ctx.font = `600 42px Inter, Arial, sans-serif`;
  ctx.fillStyle = "#475569";
  ctx.fillText("Malý meteorológ / Malá meteorologička", W / 2, 470);

  ctx.font = `800 96px ${display}`;
  ctx.fillStyle = "#2f80ed";
  ctx.fillText(name || "________________", W / 2, 640);

  ctx.font = `500 40px Inter, Arial, sans-serif`;
  ctx.fillStyle = "#1f2a44";
  ctx.fillText(line, W / 2, 740);
  ctx.fillText("a vie, ako sa správať pri búrke, vetre, daždi aj horúčave.", W / 2, 795);

  ctx.font = `500 32px Inter, Arial, sans-serif`;
  ctx.fillStyle = "#64748b";
  ctx.fillText(new Date().toLocaleDateString("sk-SK"), W / 2 - 380, 960);
  ctx.fillText("Severe Weather Slovakia · swsko.sk", W / 2 + 300, 960);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 520, 915);
  ctx.lineTo(W / 2 - 240, 915);
  ctx.moveTo(W / 2 + 80, 915);
  ctx.lineTo(W / 2 + 520, 915);
  ctx.stroke();
  return c;
}

/** Diplom s menom dieťaťa – na stiahnutie ako obrázok alebo na vytlačenie. */
export default function KidsDiploma({ line }: { line: string }) {
  const progress = useKidsProgress();
  const [name, setName] = useState(progress.name ?? "");
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      saveKidName(name.trim());
      const c = await drawDiploma(name.trim(), line);
      const a = document.createElement("a");
      a.href = c.toDataURL("image/png");
      a.download = `diplom-${(name.trim() || "meteorolog").toLowerCase().replace(/\s+/g, "-")}.png`;
      a.click();
    } finally {
      setBusy(false);
    }
  }

  async function print() {
    setBusy(true);
    try {
      saveKidName(name.trim());
      const c = await drawDiploma(name.trim(), line);
      const url = c.toDataURL("image/png");
      const w = window.open("", "_blank");
      if (!w) return;
      w.document.write(
        `<html><head><title>Diplom</title><style>@page{size:landscape;margin:0}body{margin:0}img{width:100%}</style></head><body><img src="${url}" onload="setTimeout(function(){print()},200)"></body></html>`,
      );
      w.document.close();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 p-4 text-left">
      <p className="kids-font flex items-center gap-2 text-lg font-bold text-foreground">
        <Award className="h-5 w-5 text-primary" /> Tvoj diplom
      </p>
      <label className="mt-2 block text-sm text-muted-foreground" htmlFor="kids-diploma-name">
        Napíš svoje meno:
      </label>
      <Input
        id="kids-diploma-name"
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        placeholder="Meno a priezvisko"
        className="mt-1 bg-card text-base"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={download} disabled={busy} size="lg">
          <Download className="mr-2 h-4 w-4" /> Stiahnuť diplom
        </Button>
        <Button onClick={print} disabled={busy} size="lg" variant="outline">
          <Printer className="mr-2 h-4 w-4" /> Vytlačiť
        </Button>
      </div>
    </div>
  );
}
