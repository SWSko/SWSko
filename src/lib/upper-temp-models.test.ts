import { describe, expect, it } from "vitest";
import { UPPER_MODELS, UPPER_MODEL_CONFIG } from "./upper-temp-models";

describe("upper-air model selection", () => {
  it("adds ICON-EU as the third model without replacing GFS or ICON", () => {
    expect(UPPER_MODELS).toEqual(["gfs", "icon", "icon-eu"]);
  });
  it("requests the regional ICON-EU rather than global ICON", () => {
    expect(UPPER_MODEL_CONFIG["icon-eu"].providerId).toBe("icon_eu");
    expect(UPPER_MODEL_CONFIG.icon.providerId).toBe("icon_global");
  });
});