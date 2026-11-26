import { useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import { Maximize2, Minimize2 } from "lucide-react";

/**
 * Tlačidlo „Celá obrazovka" vnútri Leaflet mapy (patrí do MapContainer).
 * Rodičovský obal mapy sa roztiahne cez celý displej (funguje aj na iPhone,
 * kde Fullscreen API pre prvky nie je); Esc alebo tlačidlo ho vráti späť.
 */
export default function MapFullscreen() {
  const map = useMap();
  const [full, setFull] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  // Výrez pred prepnutím – po zmene veľkosti sa naň mapa znova prispôsobí.
  const view = useRef<L.LatLngBounds | null>(null);

  useEffect(() => {
    if (!btn.current) return;
    L.DomEvent.disableClickPropagation(btn.current);
    L.DomEvent.disableScrollPropagation(btn.current);
  }, []);

  useEffect(() => {
    const wrap = map.getContainer().parentElement;
    if (!wrap) return;
    wrap.classList.toggle("sws-map-full", full);
    document.body.classList.toggle("sws-map-full-open", full);
    const t = window.setTimeout(() => {
      map.invalidateSize();
      if (view.current) map.fitBounds(view.current, { animate: false });
    }, 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
    };
    if (full) window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [full, map]);

  useEffect(
    () => () => {
      map.getContainer().parentElement?.classList.remove("sws-map-full");
      document.body.classList.remove("sws-map-full-open");
    },
    [map],
  );

  return (
    <button
      ref={btn}
      type="button"
      onClick={() => {
        view.current = map.getBounds();
        setFull((v) => !v);
      }}
      aria-label={full ? "Zavrieť celú obrazovku" : "Mapa na celú obrazovku"}
      aria-pressed={full}
      className="absolute bottom-3 left-3 z-[1000] flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-background/90 text-foreground shadow-lg backdrop-blur"
    >
      {full ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
    </button>
  );
}
