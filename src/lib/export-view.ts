import { useEffect, useState } from "react";

/**
 * Priblížený výrez mapy pre stiahnutie obrázka.
 * Mapa (cez MapFullscreen) sem zapíše svoj výrez, keď ju používateľ priblíži;
 * pri oddialení na celé územie výrez zmaže. Kreslenie obrázkov (drawBaseMap,
 * drawRegionMap) ho potom použije namiesto celej krajiny.
 */
export type ViewBox = { south: number; west: number; north: number; east: number };

let current: { owner: object; view: ViewBox } | null = null;
const listeners = new Set<(v: ViewBox | null) => void>();

export function setZoomView(owner: object, view: ViewBox | null) {
  if (view) current = { owner, view };
  else if (current?.owner === owner) current = null;
  else return;
  listeners.forEach((fn) => fn(current?.view ?? null));
}

export function getZoomView(): ViewBox | null {
  return current?.view ?? null;
}

export function useZoomView(): ViewBox | null {
  const [view, setView] = useState<ViewBox | null>(getZoomView());
  useEffect(() => {
    listeners.add(setView);
    setView(getZoomView());
    return () => {
      listeners.delete(setView);
    };
  }, []);
  return view;
}

/** Orezanie mapy v obrázku je aktívne – dáta mimo výrezu sa nekreslia cez nadpisy a legendu. */
let clipOpen: { ctx: CanvasRenderingContext2D; frame: [number, number, number, number] } | null =
  null;

export function openMapClip(
  ctx: CanvasRenderingContext2D,
  frame: [number, number, number, number],
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame[0], frame[1], frame[2], frame[3]);
  ctx.clip();
  clipOpen = { ctx, frame };
}

/** Ukončí orezanie mapy (volá sa po nakreslení dát na mapu, pred súhrnom pod mapou). */
export function finishMap(ctx: CanvasRenderingContext2D) {
  if (!clipOpen || clipOpen.ctx !== ctx) return;
  const [x, y, w, h] = clipOpen.frame;
  clipOpen = null;
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}
