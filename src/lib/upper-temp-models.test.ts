import { describe, expect, it } from "vitest";
import { UPPER_MODELS, UPPER_MODEL_LABEL } from "./upper-temp-models";

describe("upper-air models", () => {
  it("offers GFS, ECMWF and ICON from open data", () => {
    expect(UPPER_MODELS).toEqual(["gfs", "ecmwf", "icon"]);
    expect(UPPER_MODELS.map((m) => UPPER_MODEL_LABEL[m])).toEqual(["GFS", "ECMWF", "ICON"]);
  });
});
