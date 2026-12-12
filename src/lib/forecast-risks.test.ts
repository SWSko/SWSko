import { describe, expect, it } from "vitest";
import { dayRisks, type RiskInput } from "./forecast-risks";

const base: RiskInput = {
  date: "2026-12-12",
  tempMin: 2,
  tempMax: 6,
  gust: 30,
  precip: 0,
  snow: 0,
  storm: 0,
  type: null,
};
const ids = (d: Partial<RiskInput>) => dayRisks({ ...base, ...d }).map((r) => r.id);

describe("dayRisks", () => {
  it("pokojný deň nemá žiadny štítok", () => {
    expect(ids({})).toEqual([]);
  });

  it("nárazy od 55 km/h, silný vietor od 70 km/h, pod prahom nič", () => {
    expect(ids({ gust: 54 })).toEqual([]);
    expect(dayRisks({ ...base, gust: 62 })).toEqual([
      { id: "wind", label: "Nárazy vetra 62 km/h", level: "warn" },
    ]);
    expect(dayRisks({ ...base, gust: 75 })).toEqual([
      { id: "wind", label: "Silný vietor 75 km/h", level: "warn" },
    ]);
    expect(dayRisks({ ...base, gust: 90 })[0]?.level).toBe("danger");
  });

  it("výdatné zrážky od 15 mm, nový sneh od 5 cm (sneh nahrádza štítok zrážok)", () => {
    expect(ids({ precip: 14 })).toEqual([]);
    expect(ids({ precip: 18 })).toEqual(["rain"]);
    expect(ids({ precip: 18, snow: 4 })).toEqual(["rain"]);
    expect(dayRisks({ ...base, precip: 18, snow: 12 })).toEqual([
      { id: "snow", label: "Nový sneh 12 cm", level: "warn" },
    ]);
  });

  it("bežný zimný mráz nehlási, silný mráz áno", () => {
    expect(ids({ tempMin: -4 })).toEqual([]);
    expect(ids({ tempMin: -12 })).toEqual(["frost"]);
  });

  it("vo vegetačnom období hlási mráz aj možný prízemný mráz", () => {
    expect(dayRisks({ ...base, date: "2027-04-20", tempMin: -1 })[0]?.label).toBe("Mráz");
    expect(dayRisks({ ...base, date: "2027-05-10", tempMin: 2 })[0]?.label).toBe(
      "Možný prízemný mráz",
    );
    expect(ids({ date: "2027-05-10", tempMin: 5 })).toEqual([]);
  });

  it("mrznúci dážď je poľadovica a nebezpečné štítky idú prvé", () => {
    expect(ids({ gust: 60, type: "mrznúci dážď", precip: 1 })).toEqual(["ice", "wind"]);
    expect(ids({ gust: 60, tempMin: -12 })).toEqual(["frost", "wind"]);
  });

  it("búrky od 50 % a horúčava od 33 °C", () => {
    expect(ids({ date: "2027-07-10", tempMin: 18, storm: 55, tempMax: 34 })).toEqual([
      "storm",
      "heat",
    ]);
  });
});
