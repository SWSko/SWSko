import type { PrecipClassifyOptions } from "@/lib/precip-field";
import type { PrecipClusterOptions } from "@/lib/precip-clusters";

export const RADAR_TUNING_KEY = "sws-radar-tuning";

export type RadarTuningConfig = {
  classify?: PrecipClassifyOptions;
  cluster?: PrecipClusterOptions;
  persistence?: boolean;
};

export const DEFAULT_RADAR_TUNING: RadarTuningConfig = {
  classify: {},
  cluster: {},
  persistence: true,
};

export function loadRadarTuning(): RadarTuningConfig {
  if (typeof window === "undefined") return DEFAULT_RADAR_TUNING;
  try {
    const raw = window.localStorage.getItem(RADAR_TUNING_KEY);
    if (!raw) return DEFAULT_RADAR_TUNING;
    const parsed = JSON.parse(raw) as RadarTuningConfig;
    return {
      ...DEFAULT_RADAR_TUNING,
      ...parsed,
      classify: { ...DEFAULT_RADAR_TUNING.classify, ...parsed.classify },
      cluster: { ...DEFAULT_RADAR_TUNING.cluster, ...parsed.cluster },
    };
  } catch {
    return DEFAULT_RADAR_TUNING;
  }
}

export function saveRadarTuning(config: RadarTuningConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RADAR_TUNING_KEY, JSON.stringify(config));
  } catch {
    /* ignore */
  }
}
