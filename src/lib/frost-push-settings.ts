/** Nastavenie automatických push upozornení na mráz (site_settings, kľúč frost_push). */
export const FROST_PUSH_KEY = "frost_push";

export type FrostPushSettings = {
  /** Hlavný vypínač upozornení. */
  enabled: boolean;
  /** Prah prízemnej teploty (5 cm nad zemou) v °C. */
  threshold: number;
};

export const FROST_PUSH_DEFAULTS: FrostPushSettings = { enabled: true, threshold: 0.5 };

export function parseFrostPushSettings(value: unknown): FrostPushSettings {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const t = typeof v.threshold === "number" && Number.isFinite(v.threshold) ? v.threshold : NaN;
  return {
    enabled: typeof v.enabled === "boolean" ? v.enabled : FROST_PUSH_DEFAULTS.enabled,
    threshold: t >= -10 && t <= 10 ? t : FROST_PUSH_DEFAULTS.threshold,
  };
}
