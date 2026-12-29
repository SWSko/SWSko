import { describe, expect, it } from "vitest";
import { chartHour } from "@/components/HourlyForecast";
import type { HourPoint } from "@/lib/hourly-forecast.types";

const hour = (x: Partial<HourPoint>): HourPoint => ({
  time: "2026-12-29T15:00",
  temp: 0,
  apparent: -4,
  precipProb: 60,
  precip: 1,
  snow: 0,
  wind: 10,
  gust: 20,
  humidity: 90,
  cloud: 100,
  code: 61,
  ...x,
});

describe("hodina grafu okresu", () => {
  it("prepočíta sneh v cm na vodu a určí druh zrážok", () => {
    expect(chartHour(hour({ snow: 0.7, code: 73 }))).toMatchObject({ snowCm: 0.7, type: "sneh" });
    expect(chartHour(hour({ snow: 0.7 })).snow).toBeCloseTo(1);
    expect(chartHour(hour({ snow: 0.35 })).type).toBe("dážď so snehom");
    expect(chartHour(hour({})).type).toBe("dážď");
    expect(chartHour(hour({ code: 66 })).type).toBe("mrznúci dážď");
  });
  it("slabé zrážky 0,1 mm majú druh, sucho nie", () => {
    expect(chartHour(hour({ precip: 0.1, snow: 0.07 })).type).toBe("sneh");
    expect(chartHour(hour({ precip: 0 })).type).toBeNull();
    expect(chartHour(hour({ precip: null, snow: null }))).toMatchObject({ precip: 0, snow: 0 });
  });
});
