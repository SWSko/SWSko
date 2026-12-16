import { describe, expect, it } from "vitest";
import { selectSnowMapData } from "./snow-map-source";

describe("exclusive snow map source", () => {
  const people = [{ id: "report", depth: 10 }];
  const shmu = [{ id: "station", depth: 3 }];

  it("shows only SHMÚ measurements when SHMÚ is selected", () => {
    expect(selectSnowMapData("shmu", people, shmu)).toEqual({ points: [], stations: shmu });
  });

  it("shows only people's reports when people are selected", () => {
    expect(selectSnowMapData("people", people, shmu)).toEqual({ points: people, stations: [] });
  });

  it("does not substitute reports when the selected SHMÚ source is empty", () => {
    expect(selectSnowMapData("shmu", people, [])).toEqual({ points: [], stations: [] });
  });
});
