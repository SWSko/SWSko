/** Sťahovaný obrázok bleskovej bilancie (tmavý dizajn ako ostatné exporty). Len v prehliadači. */
export async function exportLightningImage(o: {
  svgId: string;
  period: string;
  total: number;
  top: { okres: string; strikes: number }[];
  date: string;
}): Promise<void> {
  const svgEl = document.getElementById(o.svgId);
  if (!svgEl) throw new Error("Mapa nie je pripravená");
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  const [, , vw = "1000", vh = "500"] = (clone.getAttribute("viewBox") ?? "").split(" ");
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", vw);
  clone.setAttribute("height", vh);
  clone
    .querySelectorAll("[fill='var(--muted)']")
    .forEach((el) => el.setAttribute("fill", "#27303d"));
  clone.querySelectorAll("path").forEach((el) => {
    el.setAttribute("stroke", "#0b1220");
    el.setAttribute("stroke-width", "1.2");
  });
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }),
  );
  const img = new Image();
  img.src = url;
  await img.decode();

  const S = 1200,
    pad = 56;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  if (!g) throw new Error("Canvas nie je dostupný");
  g.fillStyle = "#0b1220";
  g.fillRect(0, 0, S, S);

  g.fillStyle = "#fff";
  g.font = "800 58px sans-serif";
  g.fillText("BLESKOVÁ BILANCIA", pad, 104);
  g.font = "600 30px sans-serif";
  g.fillStyle = "#cbd5e1";
  g.fillText(`Slovensko · ${o.period} · ${o.date}`, pad, 152);

  g.fillStyle = "#FFAF7B";
  g.font = "800 120px sans-serif";
  const totalText = o.total.toLocaleString("sk-SK");
  g.fillText(totalText, pad, 300);
  const tw = g.measureText(totalText).width;
  g.fillStyle = "#cbd5e1";
  g.font = "600 32px sans-serif";
  g.fillText("zaznamenaných výbojov", pad + tw + 22, 296);

  const mw = S - pad * 2;
  const mh = Math.min(520, (mw * Number(vh)) / Number(vw));
  const mwFit = (mh * Number(vw)) / Number(vh);
  g.drawImage(img, pad + (mw - mwFit) / 2, 340, mwFit, mh);
  URL.revokeObjectURL(url);

  let y = 340 + mh + 62;
  g.fillStyle = "#fff";
  g.font = "700 30px sans-serif";
  g.fillText(o.top.length ? "Najviac výbojov" : "Bez zaznamenaných výbojov", pad, y);
  g.font = "600 28px sans-serif";
  const colW = mw / 2;
  o.top.slice(0, 6).forEach((t, i) => {
    const x = pad + (i % 2) * colW;
    const yy = y + 48 + Math.floor(i / 2) * 44;
    g.fillStyle = "#94a3b8";
    g.fillText(`${i + 1}.`, x, yy);
    g.fillStyle = "#fff";
    g.fillText(t.okres, x + 44, yy);
    g.fillStyle = "#FFAF7B";
    g.textAlign = "right";
    g.fillText(t.strikes.toLocaleString("sk-SK"), x + colW - 30, yy);
    g.textAlign = "left";
  });

  g.fillStyle = "#94a3b8";
  g.font = "500 22px sans-serif";
  g.fillText(
    "Severe Weather Slovakia · swsko.sk · dáta Blitzortung.org (orientačné počty)",
    pad,
    S - 40,
  );

  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Obrázok sa nepodarilo vytvoriť");
  const a = document.createElement("a");
  const href = URL.createObjectURL(blob);
  a.href = href;
  a.download = `sws-blesky-bilancia-${o.date.replace(/\D+/g, "")}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}
