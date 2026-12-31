import { useEffect, useState } from "react";
import { aladinFrameUrl, type AladinManifest } from "@/lib/aladin";
import { logError } from "@/lib/log-error";
import { GUST_LAYER, computeGustMax } from "@/lib/gust-max";

type State = { frames: ReadonlyMap<number, string>; failed: boolean };
const EMPTY: State = { frames: new Map(), failed: false };

/** Obrázky najvyššieho nárazu pre hodiny obdobia; pribúdajú postupne od začiatku. */
export function useGustMax(
  enabled: boolean,
  base: string,
  manifest: AladinManifest | null,
  hours: number[],
): State {
  const [state, setState] = useState<State>(EMPTY);
  const key = hours.join();
  useEffect(() => {
    const spec = manifest?.layers[GUST_LAYER];
    if (!enabled || !manifest || !spec || !hours.length) return;
    const controller = new AbortController();
    const urls: string[] = [];
    computeGustMax({
      hours,
      frameUrl: (h) => aladinFrameUrl(base, manifest, GUST_LAYER, h),
      legend: spec.legend,
      signal: controller.signal,
      onFrame: (hour, png) => {
        const url = URL.createObjectURL(png);
        urls.push(url);
        setState((s) => ({ ...s, frames: new Map(s.frames).set(hour, url) }));
      },
    }).catch((e: unknown) => {
      if (controller.signal.aborted) return;
      logError("useGustMax")(e);
      setState((s) => ({ ...s, failed: true }));
    });
    return () => {
      controller.abort();
      setState(EMPTY);
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, base, manifest, key]);
  return state;
}
