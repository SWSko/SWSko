import { describe, expect, it } from "vitest";
import { SNOW_STOPS } from "@/lib/snow";
import {
  districtSnow,
  normalizeName,
  SNOW_BANDS,
  snowImageFilename,
  snowPlace,
  type SnowImagePoint,
} from "@/lib/snow-image-common";

const p = (over: Partial<SnowImagePoint>): SnowImagePoint => ({
  id: Math.random().toString(36).slice(2),
  lat: 48.7,
  lon: 19.7,
  depth: 0,
  lokalita: "Miesto",
  okres: null,
  created_at: new Date().toISOString(),
  note: "",
  ...over,
});

describe("districtSnow", () => {
  it("spočíta a spriemeruje hlásenia v okrese", () => {
    const d = districtSnow([
      p({ lokalita: "Devín", okres: "Bratislava - Devín", depth: 4 }),
      p({ lokalita: "Karloveská", okres: "Bratislava - Devín", depth: 8 }),
      p({ lokalita: "Horská", okres: "Košice - okolie", depth: 30 }),
    ]);
    expect(d).toHaveLength(2);
    expect(d[0]).toMatchObject({ okres: "Košice - okolie", max: 30, avg: 30, n: 1 });
    expect(d[1]).toMatchObject({ okres: "Bratislava - Devín", max: 8, avg: 6, n: 2 });
  });

  it("vynechá hlásenia bez okresu", () => {
    expect(districtSnow([p({ okres: null }), p({ okres: "  " })])).toEqual([]);
  });
});

describe("SNOW_BANDS", () => {
  it("je odvodená zo SNOW_STOPS a končí pásom „nad 100 cm“", () => {
    expect(SNOW_BANDS).toHaveLength(SNOW_STOPS.length);
    expect(SNOW_BANDS[0]).toMatchObject({ from: 0, label: "0–1 cm" });
    expect(SNOW_BANDS[SNOW_BANDS.length - 1]).toMatchObject({ from: 100, label: "nad 100 cm" });
    expect(SNOW_BANDS.map((b) => b.from)).toEqual(SNOW_STOPS.map(([v]) => v));
  });
});

describe("snowPlace", () => {
  it("použije „lokalita, okres X“", () => {
    expect(snowPlace(p({ lokalita: "Koliba", okres: "Bratislava IV" }))).toBe("Koliba, okres Bratislava IV");
  });

  it("nepakuje ten istý názov dvakrát", () => {
    expect(snowPlace(p({ lokalita: "Nitra", okres: "Nitra" }))).toBe("okres Nitra");
    expect(snowPlace(p({ lokalita: "Devín", okres: null }))).toBe("Devín");
  });
});

describe("normalizeName", () => {
  it("porovná názvy bez diakritiky a medzier navyše", () => {
    expect(normalizeName("  Piešťany ")).toBe("piestany");
    expect(normalizeName("Košice - okolie")).toBe("kosice - okolie");
    expect(normalizeName("Piešťany")).toBe(normalizeName("PIEŠŤANY"));
  });
});

describe("snowImageFilename", () => {
  it("má predponu sws-sneh a končí .png", () => {
    expect(snowImageFilename()).toMatch(/^sws-sneh-\d{8}-\d{4}\.png$/);
  });
});
