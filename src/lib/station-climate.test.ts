import { describe, expect, it } from "vitest";
import {
  type ClimateDay,
  compare,
  defaultYear,
  extremeDay,
  longestDry,
  monthValues,
  pairDays,
  parseClimateIndex,
  parseClimateMonth,
} from "@/lib/station-climate";

const day = (d: string, over: Partial<ClimateDay> = {}): ClimateDay => ({
  day: d,
  tmax: null,
  tmin: null,
  tavg: null,
  precip: null,
  sun: null,
  snow: null,
  ...over,
});
const range = (from: string, n: number, over: Partial<ClimateDay>) =>
  Array.from({ length: n }, (_, i) =>
    day(
      new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10),
      over,
    ),
  );

describe("parseClimateMonth", () => {
  const stations = [1, 2, 3, 4, 5].map((id) => ({ id, lat: 48 + id / 100, lon: 19 }));
  const raw = (id: number, d: number, over: Record<string, unknown> = {}) => ({
    ind_kli: id,
    datum: `2026-05-0${d}`,
    t7: 10,
    t14: 20,
    t21: 12,
    t_max: 21,
    t_min: 5,
    zra_uhrn: null,
    sln_svit: -1,
    sneh_pokr: -1,
    ...over,
  });

  it("prázdne zrážky sú nula, stopa je nula a kódy snehu a slnka vynechá", () => {
    const [a, b] = parseClimateMonth(
      [raw(1, 1), raw(1, 2, { zra_uhrn: -1, sneh_pokr: 995 })],
      stations,
    );
    expect(a).toMatchObject({ precip: 0, sun: null, snow: null, tavg: 13.5 });
    expect(b).toMatchObject({ precip: 0, snow: null });
  });

  it("opakované prázdne pole pri daždi na všetkých susedoch je výpadok", () => {
    const rows = parseClimateMonth(
      [1, 2].flatMap((d) => [raw(1, d), ...[2, 3, 4, 5].map((id) => raw(id, d, { zra_uhrn: 10 }))]),
      stations,
    );
    expect(rows.filter((r) => r.station_id === 1).map((r) => r.precip)).toEqual([null, null]);
  });

  it("neznámu stanicu preskočí", () => {
    expect(parseClimateMonth([raw(99, 1)], stations)).toEqual([]);
  });
});

it("parseClimateIndex prečíta mesiace a čas zmeny", () => {
  const html = '<a href="2026-09/">2026-09/</a>   2026-12-01 08:30   -';
  expect([...parseClimateIndex(html)]).toEqual([["2026-09", "2026-12-01 08:30"]]);
});

describe("porovnanie", () => {
  it("porovná len rovnaké dni v roku", () => {
    const a = range("2026-01-01", 10, { precip: 2 });
    const b = range("2025-01-01", 365, { precip: 1 });
    expect(compare(a, b, "precip")).toEqual({ until: "01-10", a: 20, b: 10 });
  });

  it("skončí pri veľkej medzere a neporovnáva rad, ktorý nezačína v januári", () => {
    const a = [...range("2026-01-01", 5, { tmax: 1 }), ...range("2026-03-01", 5, { tmax: 1 })];
    expect(pairDays(a, a, "tmax")?.until).toBe("01-05");
    expect(pairDays(range("2026-07-01", 5, { tmax: 1 }), a, "tmax")).toBeNull();
  });
});

it("mesiac s malým počtom dní nemá hodnotu", () => {
  const v = monthValues(
    [...range("2026-01-01", 31, { precip: 1 }), ...range("2026-02-01", 10, { precip: 1 })],
    2026,
    "precip",
    "2026-12-28",
  );
  expect(v.slice(0, 3)).toEqual([31, null, null]);
});

it("najdlhšie sucho preruší dážď aj chýbajúci deň", () => {
  const days = [
    ...range("2026-01-01", 4, { precip: 0.4 }),
    day("2026-01-05", { precip: 5 }),
    ...range("2026-01-06", 3, { precip: 0 }),
    ...range("2026-01-10", 2, { precip: 0 }),
  ];
  expect(longestDry(days)).toEqual({ from: "2026-01-01", to: "2026-01-04", days: 4 });
});

it("extrém a predvolený rok", () => {
  const days = [day("2026-01-01", { tmin: -3 }), day("2026-01-02", { tmin: -9 })];
  expect(extremeDay(days, "tmin", true)).toEqual({ day: "2026-01-02", value: -9 });
  expect([defaultYear("2027-01-15"), defaultYear("2027-02-01")]).toEqual([2026, 2027]);
});
