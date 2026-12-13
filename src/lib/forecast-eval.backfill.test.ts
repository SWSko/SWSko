import { describe, expect, it } from "vitest";
import { EVAL_STATIONS } from "./forecast-eval";
import { ownRows, parsePreviousRuns } from "./forecast-eval.server";

describe("spätné doplnenie predpovedí", () => {
  it("Previous Runs: hodinové hodnoty dňa → denné max/min, úhrn a náraz", () => {
    const time = Array.from(
      { length: 24 },
      (_, h) => `2026-12-12T${String(h).padStart(2, "0")}:00`,
    );
    const point = {
      hourly: {
        time,
        temperature_2m_previous_day1_gfs_seamless: time.map((_, h) => -3 + h * 0.25),
        precipitation_previous_day1_gfs_seamless: time.map((_, h) => (h < 4 ? 0.5 : 0)),
        wind_gusts_10m_previous_day1_gfs_seamless: time.map((_, h) => 20 + h),
        // model bez dát sa neuloží
        temperature_2m_previous_day1_ukmo_seamless: time.map(() => null),
      },
    };
    const rows = parsePreviousRuns(
      EVAL_STATIONS.map(() => point),
      "2026-12-12",
      ["gfs_seamless", "ukmo_seamless"],
    );
    expect(rows).toHaveLength(EVAL_STATIONS.length);
    expect(rows[0]).toMatchObject({
      model: "gfs_seamless",
      tmax: 2.8,
      tmin: -3,
      precip: 2,
      gust: 43,
      model_run: "previous_day1",
    });
  });

  it("vlastný model: deň z districts.json v bodoch staníc", () => {
    const id = EVAL_STATIONS[0]!.id;
    const rows = ownRows(
      {
        run: "2026-12-11T12:00:00Z",
        stations: [
          { id, days: [{ date: "2026-12-12", tmax: 1.2, tmin: -4, precip: 0.3, gust: 35 }] },
          { id: -1, days: [{ date: "2026-12-12", tmax: 0, tmin: 0, precip: 0, gust: null }] },
        ],
      },
      "2026-12-12",
      "icon_eu",
    );
    expect(rows).toEqual([
      {
        target_date: "2026-12-12",
        station_id: id,
        model: "icon_eu",
        tmax: 1.2,
        tmin: -4,
        precip: 0.3,
        gust: 35,
        model_run: "2026-12-11T12:00:00Z",
      },
    ]);
  });
});
