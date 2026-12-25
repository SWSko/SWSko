import { describe, expect, it } from "vitest";
import { addDays, buildWeatherDays, dayReasons, type WeatherDay } from "./weather-days";

const [a, b] = buildWeatherDays(["2026-07-01", "2026-07-02"], {
  lightning: [
    { day: "2026-07-01", okres: "Žilina", strikes: 900 },
    { day: "2026-07-01", okres: "Martin", strikes: 300 },
  ],
  temps: [
    { day: "2026-07-01", station_name: "Hurbanovo", max_temp: 36.2, min_temp: 18 },
    { day: "2026-07-01", station_name: "Lomnický štít", max_temp: 12, min_temp: 2 },
  ],
  observations: [
    { target_date: "2026-07-01", station_name: "Chopok", precip: 60, gust: 140 },
    { target_date: "2026-07-01", station_name: "Žilina", precip: 12, gust: 61 },
  ],
  reports: [
    { day: "2026-07-02", typ: "Hmla" },
    { day: "2026-07-02", typ: "Hmla" },
  ],
  reportsSince: "2026-07-02",
}) as [WeatherDay, WeatherDay];

describe("archív počasia", () => {
  it("vynechá hrebene a sčíta blesky", () => {
    expect(a.gust).toEqual({ value: 61, station: "Žilina" });
    expect(a.tmin).toEqual({ value: 18, station: "Hurbanovo" });
    expect(a.strikes).toBe(1200);
    expect(a.okresy[0]).toEqual({ okres: "Žilina", strikes: 900 });
  });
  it("dôvody zaradenia", () => {
    expect(dayReasons(a).map((r) => r.id)).toEqual(["burky", "horucava"]);
    expect(dayReasons(b)).toEqual([]);
  });
  it("búrka z hlásení aj bez bleskov (Búrka a Krupobitie)", () => {
    const d = {
      ...b,
      reports: [
        { typ: "Krupobitie", count: 6 },
        { typ: "Búrka", count: 4 },
      ],
    };
    expect(dayReasons(d)[0]).toMatchObject({ id: "burky", text: "10 hlásení búrok a krúp" });
  });
  it("rozlíši premazané hlásenia od dňa bez hlásení", () => {
    expect(a.reports).toBeNull();
    expect(b.reports).toEqual([{ typ: "Hmla", count: 2 }]);
  });
  it("posun dňa cez mesiac", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
