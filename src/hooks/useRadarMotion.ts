import { useEffect, useState } from "react";
import { fetchRadarMotionField, type RadarMotionField } from "@/lib/radar-motion";

/** Načíta a periodicky obnovuje radarové pole na odhad smeru pohybu zrážok. */
export function useRadarMotion(enabled = true): RadarMotionField | null {
  const [field, setField] = useState<RadarMotionField | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancel = false;
    const load = () => {
      fetchRadarMotionField().then((f) => {
        if (!cancel && f) setField(f);
      });
    };
    load();
    const t = window.setInterval(load, 5 * 60 * 1000);
    return () => {
      cancel = true;
      window.clearInterval(t);
    };
  }, [enabled]);

  return field;
}
