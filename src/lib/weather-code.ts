import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  type LucideIcon,
} from "lucide-react";

/** WMO kód počasia (Open-Meteo weather_code) → ikona a krátky popis. */
export function weatherCodeInfo(
  code: number | null | undefined,
): { Icon: LucideIcon; label: string } | null {
  if (code == null) return null;
  if (code === 0) return { Icon: Sun, label: "jasno" };
  if (code <= 2) return { Icon: CloudSun, label: "polojasno" };
  if (code === 3) return { Icon: Cloud, label: "zamračené" };
  if (code === 45 || code === 48) return { Icon: CloudFog, label: "hmla" };
  if (code >= 51 && code <= 55) return { Icon: CloudDrizzle, label: "mrholenie" };
  if (code === 56 || code === 57 || code === 66 || code === 67)
    return { Icon: CloudRain, label: "mrznúci dážď" };
  if (code >= 61 && code <= 65) return { Icon: CloudRain, label: "dážď" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return { Icon: CloudSnow, label: "sneženie" };
  if (code >= 80 && code <= 82) return { Icon: CloudRain, label: "prehánky" };
  if (code >= 95) return { Icon: CloudLightning, label: "búrky" };
  return { Icon: Cloud, label: "oblačno" };
}

/** Najčastejší kód medzi modelmi (pri zhode vyhrá závažnejší – vyšší kód). */
export function consensusCode(codes: Array<number | null | undefined>): number | null {
  const counts = new Map<number, number>();
  for (const c of codes) if (c != null) counts.set(c, (counts.get(c) ?? 0) + 1);
  let best: number | null = null;
  let bestN = 0;
  for (const [c, n] of counts)
    if (n > bestN || (n === bestN && best != null && c > best)) [best, bestN] = [c, n];
  return best;
}
