import { CloudRain, MapPin, Radar, Wind, Zap, type LucideIcon } from "lucide-react";

export type LayerKey = "radar" | "zrazky" | "blesky" | "vietor" | "hlasenia";

export const LAYERS: { key: LayerKey; label: string; icon: LucideIcon }[] = [
  { key: "radar", label: "Radar", icon: Radar },
  { key: "zrazky", label: "Zrážky", icon: CloudRain },
  { key: "blesky", label: "Blesky", icon: Zap },
  { key: "vietor", label: "Vietor", icon: Wind },
  { key: "hlasenia", label: "Hlásenia", icon: MapPin },
];

export function isLayerKey(v: unknown): v is LayerKey {
  return typeof v === "string" && LAYERS.some((l) => l.key === v);
}
