/**
 * Admin: mapa najvyšších nárazov vetra. V každom bode ostáva najsilnejší náraz od začiatku
 * obdobia po zvolený čas. Počíta sa v prehliadači z hodinových obrázkov vrstvy „naraz“:
 * tie majú len farby stupnice, takže farba bodu = trieda rýchlosti.
 */
import type { AladinLayer, AladinManifest } from "@/lib/aladin";

export const GUST_LAYER = "naraz";
export const GUST_MAX_LAYER = "naraz_max";

/** Pridá do zoznamu vrstiev najvyšší náraz hneď za nárazy. */
export const withGustMax = <T extends { id: string; short: string }>(layers: T[]) =>
  layers.flatMap((l): Array<{ id: string; short: string }> =>
    l.id === GUST_LAYER ? [l, { id: GUST_MAX_LAYER, short: "Najvyšší náraz (súhrn)" }] : [l],
  );

/** Doplní vrstvu do manifestu, keď ju stránka ponúka a model má nárazy. */
export function addGustMax(m: AladinManifest, wanted: boolean): AladinManifest {
  const gust = m.layers[GUST_LAYER];
  if (!wanted || !gust) return m;
  // nultá hodina nemá za sebou žiadne obdobie
  const hours = gust.hours.filter((h) => h > 0);
  return {
    ...m,
    layers: { ...m.layers, [GUST_MAX_LAYER]: { ...gust, hours, label: "Najvyšší náraz vetra" } },
  };
}

/** Hodina, od ktorej platí obdobie začínajúce snímkou `first` (snímka je náraz za predošlý krok). */
export function periodStart(hours: number[], first: number): number {
  const i = hours.indexOf(first);
  return i > 0 ? hours[i - 1]! : Math.max(0, first - 1);
}

const hexRgb = (c: string) =>
  [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];

/** Trieda bodu podľa farby: 0 = pod stupnicou (priehľadné), 1… = položka legendy. */
export function gustClassifier(legend: AladinLayer["legend"]) {
  const colors = legend.map((l) => hexRgb(l.c));
  const known = new Map<number, number>();
  return (r: number, g: number, b: number, a: number): number => {
    if (a < 8) return 0;
    const key = (r << 16) | (g << 8) | b;
    const hit = known.get(key);
    if (hit !== undefined) return hit;
    // prehliadač môže priehľadnú farbu zaokrúhliť o jednotku, preto najbližšia farba
    let best = 0;
    let bestDist = Infinity;
    colors.forEach(([cr, cg, cb], i) => {
      const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = i + 1;
      }
    });
    known.set(key, best);
    return best;
  };
}

/** Zapíše do `max` a `image` body, v ktorých je nová snímka silnejšia než doterajšie maximum. */
export function mergeGustFrame(
  frame: Uint8ClampedArray,
  max: Uint8Array,
  image: Uint8ClampedArray,
  classify: ReturnType<typeof gustClassifier>,
): void {
  for (let i = 0, p = 0; i < max.length; i++, p += 4) {
    const a = frame[p + 3]!;
    if (!a) continue;
    const cls = classify(frame[p]!, frame[p + 1]!, frame[p + 2]!, a);
    if (cls <= max[i]!) continue;
    max[i] = cls;
    image[p] = frame[p]!;
    image[p + 1] = frame[p + 1]!;
    image[p + 2] = frame[p + 2]!;
    image[p + 3] = a;
  }
}

/** Snímky sa sťahujú dopredu, aby výpočet nečakal na sieť. */
const AHEAD = 4;

async function loadFrame(url: string, signal: AbortSignal): Promise<ImageBitmap> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(String(res.status));
      return await createImageBitmap(await res.blob());
    } catch (e) {
      signal.throwIfAborted();
      if (attempt) throw e;
    }
  }
}

/** `toBlob` čaká, kým prehliadač nemá čo robiť (aj sekundy na snímku); OffscreenCanvas nečaká. */
function createCanvas() {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(1, 1);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx) return { canvas, ctx, toPng: () => canvas.convertToBlob({ type: "image/png" }) };
  }
  const canvas = document.createElement("canvas");
  return {
    canvas,
    ctx: canvas.getContext("2d", { willReadFrequently: true }),
    toPng: () =>
      new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/png")),
  };
}

/** Postupne vyrobí obrázok maxima pre každú hodinu; `onFrame` dostane hotový PNG. */
export async function computeGustMax(o: {
  hours: number[];
  frameUrl: (hour: number) => string;
  legend: AladinLayer["legend"];
  signal: AbortSignal;
  onFrame: (hour: number, png: Blob) => void;
}): Promise<void> {
  const classify = gustClassifier(o.legend);
  const { canvas, ctx, toPng } = createCanvas();
  if (!ctx) throw new Error("Prehliadač nevie mapu vypočítať.");
  let max: Uint8Array | null = null;
  let image: ImageData | null = null;
  const queue: Array<Promise<ImageBitmap>> = [];
  let next = 0;
  const refill = () => {
    while (queue.length < AHEAD && next < o.hours.length) {
      const p = loadFrame(o.frameUrl(o.hours[next++]!), o.signal);
      p.catch(() => {});
      queue.push(p);
    }
  };
  for (const hour of o.hours) {
    refill();
    const bmp = await queue.shift()!;
    o.signal.throwIfAborted();
    if (!max || !image) {
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      max = new Uint8Array(bmp.width * bmp.height);
      image = ctx.createImageData(bmp.width, bmp.height);
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    mergeGustFrame(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data,
      max,
      image.data,
      classify,
    );
    ctx.putImageData(image, 0, 0);
    const png = await toPng();
    o.signal.throwIfAborted();
    if (!png) throw new Error("Obrázok sa nepodarilo vytvoriť.");
    o.onFrame(hour, png);
  }
}
