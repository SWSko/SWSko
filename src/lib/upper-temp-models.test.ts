import { describe, expect, it } from "vitest";
import { UPPER_MODELS, UPPER_MODEL_CONFIG, supportsUpperPoint } from "./upper-temp-models";

describe("upper-air model selection", () => {
  it("adds ICON-EU as the third model without replacing GFS or ICON", () => {
    expect(UPPER_MODELS.slice(0, 3)).toEqual(["gfs", "icon", "icon-eu"]);
  });
  it("requests the regional ICON-EU rather than global ICON", () => {
    expect(UPPER_MODEL_CONFIG["icon-eu"].providerId).toBe("icon_eu");
    expect(UPPER_MODEL_CONFIG.icon.providerId).toBe("icon_global");
  });
  it("adds HARMONIE as a fourth independent model without seamless fallback", () => {
    expect(UPPER_MODELS).toEqual(["gfs", "icon", "icon-eu", "harmonie"]);
    expect(UPPER_MODEL_CONFIG.harmonie.providerId).toBe("knmi_harmonie_arome_europe");
  });
  it("includes western, central and eastern Slovakia in HARMONIE", () => {
    for (const [lat, lon] of [[48.15, 17.1], [48.7363, 19.1462], [48.72, 21.26], [49, 22.56], [47.73, 18.3]]) {
      expect(supportsUpperPoint("harmonie", lat, lon)).toBe(true);
    }
  });
  it("excludes unsupported HARMONIE points before batching", () => {
    expect(supportsUpperPoint("harmonie", 32, -24)).toBe(false);
    expect(supportsUpperPoint("harmonie", 40, 38)).toBe(false);
    expect(supportsUpperPoint("gfs", 32, -24)).toBe(true);
  });
});