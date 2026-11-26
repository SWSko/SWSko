import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { X } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Detail značky na mape. Na počítači klasický Leaflet popup, na mobile
 * spodný panel cez celú šírku mapy (neprekrýva značky a ľahšie sa zatvára).
 * Patrí do <Marker>/<CircleMarker> namiesto <Popup>.
 */
export default function MapInfo({
  children,
  className = "sws-temp-popup",
}: {
  children: ReactNode;
  className?: string;
}) {
  const isMobile = useIsMobile();
  const map = useMap();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Popup
        // Leaflet berie voľby len pri vzniku – po zistení mobilu popup vytvoríme znova.
        key={isMobile ? "m" : "d"}
        className={isMobile ? "sws-popup-hidden" : className}
        autoPan={!isMobile}
        eventHandlers={{ add: () => setOpen(true), remove: () => setOpen(false) }}
      >
        {isMobile ? null : children}
      </Popup>
      {isMobile && open
        ? createPortal(
            <div
              ref={(el) => {
                if (!el) return;
                L.DomEvent.disableClickPropagation(el);
                L.DomEvent.disableScrollPropagation(el);
              }}
              role="region"
              aria-live="polite"
              className="absolute inset-x-2 bottom-2 z-[1100] rounded-xl border border-border bg-background/95 px-4 py-3 pr-12 text-foreground shadow-2xl backdrop-blur animate-in fade-in slide-in-from-bottom-4"
            >
              <button
                type="button"
                onClick={() => map.closePopup()}
                aria-label="Zavrieť"
                className="absolute right-1.5 top-1.5 flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
              {children}
            </div>,
            map.getContainer(),
          )
        : null}
    </>
  );
}
