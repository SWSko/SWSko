import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  buildWeatherDays,
  dayReasons,
  mergeDayStations,
  monthCells,
  type WeatherDay,
} from "./weather-days";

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
    { target_date: "2026-07-01", station_name: "Malý Javorník", precip: 3, gust: 87 },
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

describe("kalendár a mapa archívu", () => {
  it("mesiac začína pondelkom a má správny počet dní", () => {
    // 1. 12. 2026 je utorok, 1. 2. 2027 pondelok
    expect(monthCells("2026-12").slice(0, 2)).toEqual([null, "2026-12-01"]);
    expect(monthCells("2026-12")).toHaveLength(32);
    expect(monthCells("2027-02")).toHaveLength(28);
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
  it("spojí teploty s vetrom a zrážkami, vietor prevedie na km/h", () => {
    const place = { lat: 49, lon: 20 };
    const out = mergeDayStations(
      [
        { id: 11934, name: "Poprad", ...place },
        { id: 11953, name: "Revúca", ...place },
        { id: 1, name: "Bez meraní", ...place },
      ],
      [{ station_id: 11934, max_temp: 5.1, min_temp: -3 }],
      [
        { station_id: "shmu-11934", max_temp: 5, min_temp: -2.9, max_gust: 10, rain: 0 },
        { station_id: "shmu-11953", max_temp: 7, min_temp: 9, max_gust: null, rain: 1.2 },
      ],
    );
    expect(out).toEqual([
      { id: 11934, name: "Poprad", ...place, tmax: 5.1, tmin: -3, gust: 36, rain: 0 },
      { id: 11953, name: "Revúca", ...place, tmax: 7, tmin: null, gust: null, rain: 1.2 },
    ]);
  });
});
