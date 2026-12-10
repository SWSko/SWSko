// Modely výškových máp – mriežky pripravuje scripts/upper/process.py (GitHub Actions).
export const UPPER_MODELS = ["gfs", "ecmwf", "icon"] as const;
export type UpperModel = (typeof UPPER_MODELS)[number];
export const UPPER_MODEL_LABEL: Record<UpperModel, string> = {
  gfs: "GFS",
  ecmwf: "ECMWF",
  icon: "ICON",
};
