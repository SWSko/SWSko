// Browser-safe model identities. Keep provider IDs distinct: ICON-EU is not ICON Global.
export const UPPER_MODELS = ["gfs", "icon", "icon-eu"] as const;
export type UpperModel = (typeof UPPER_MODELS)[number];
export const UPPER_MODEL_LABEL: Record<UpperModel, string> = {
  gfs: "GFS", icon: "ICON", "icon-eu": "ICON-EU",
};
export const UPPER_MODEL_CONFIG: Record<UpperModel, { providerId: string; step: number; north: number }> = {
  gfs: { providerId: "gfs_global", step: 2, north: 72 },
  icon: { providerId: "icon_global", step: 1, north: 72 },
  "icon-eu": { providerId: "icon_eu", step: 1, north: 71 },
};