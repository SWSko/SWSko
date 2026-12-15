import { describe, expect, it } from "vitest";
import type { Feature } from "geojson";
import {
  direction,
  distanceKm,
  emscUrl,
  nearestObecLabel,
  parseEmsc,
  placeQuakes,
  quakeColor,
  quakePlace,
  type Obec,
} from "./earthquakes";

const ev = (props: Record<string, unknown>) => ({
  properties: {
    time: "2026-12-09T21:17:15.22Z",
    lat: 49,
    lon: 21.71,
    depth: -10,
    mag: 3,
    magtype: "ml",
    flynn_region: "SLOVAKIA",
    evtype: "ke",
    unid: "a",
    ...props,
  },
});

describe("parseEmsc", () => {
  it("zemetrasenia ponechá, odstrely vynechá, zoradí od najnovších", () => {
    const out = parseEmsc({
      features: [
        ev({ unid: "a" }),
        ev({ unid: "b", time: "2026-12-10T10:00:00Z", evtype: "fe" }),
        ev({ unid: "c", evtype: "km" }),
        ev({ unid: "d", mag: null }),
      ],
    });
    expect(out.map((q) => q.id)).toEqual(["b", "a"]);
    expect(out[0]!.felt).toBe(true);
    expect(out[1]!.depth).toBe(10);
    expect(out[1]!.magType).toBe("ML");
  });
});

describe("emscUrl", () => {
  it("obdobie a magnitúda v dotaze", () => {
    const url = new URL(emscUrl(7, 3, Date.parse("2026-12-15T12:00:00Z")));
    expect(url.searchParams.get("starttime")).toBe("2026-12-08T12:00:00");
    expect(url.searchParams.get("minmag")).toBe("3");
    expect(new URL(emscUrl(7, 0)).searchParams.has("minmag")).toBe(false);
  });
});

const square: Feature = {
  type: "Feature",
  properties: { name: "Slovakia" },
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [17, 48],
        [22, 48],
        [22, 49.5],
        [17, 49.5],
        [17, 48],
      ],
    ],
  },
};

describe("placeQuakes", () => {
  const base = { time: 0, depth: 5, mag: 2, magType: "ML", region: "", felt: false };
  it("vnútri, tesne za hranicou a ďaleko", () => {
    const out = placeQuakes(
      [
        { ...base, id: "in", lat: 48.5, lon: 19 },
        { ...base, id: "near", lat: 47.9, lon: 19 }, // ~11 km
        { ...base, id: "far", lat: 46.5, lon: 19 },
      ],
      [{ code: "SK", f: square }],
    );
    expect(out.map((q) => [q.id, q.country, q.near])).toEqual([
      ["in", "SK", "SK"],
      ["near", null, "SK"],
    ]);
  });
});

describe("miesto otrasu", () => {
  const obce: Obec[] = [
    { n: "Svidník", o: "Svidník", lat: 49.306, lon: 21.567 },
    { n: "Giraltovce", o: "Svidník", lat: 49.114, lon: 21.517 },
  ];
  it("vzdialenosť a smer", () => {
    expect(distanceKm(48, 17, 49, 17)).toBeCloseTo(111.2, 0);
    expect(direction(48, 17, 49, 17)).toBe("S");
    expect(direction(48, 17, 47.5, 16.3)).toBe("JZ");
  });
  it("najbližšia obec", () => {
    expect(nearestObecLabel({ lat: 49.306, lon: 21.567 }, obce)).toBe("Svidník (okres Svidník)");
    expect(nearestObecLabel({ lat: 49.0, lon: 21.71 }, obce)).toMatch(
      /^\d+ km JV od obce Giraltovce/,
    );
  });
  it("za hranicou a v inej krajine", () => {
    const q = { id: "x", time: 0, depth: 5, mag: 2, magType: "", region: "POLAND", felt: false };
    expect(quakePlace({ ...q, lat: 49.4, lon: 21.6, country: null, near: "SK" }, obce)).toMatch(
      /^za hranicou, \d+ km S od obce Svidník/,
    );
    expect(quakePlace({ ...q, lat: 50, lon: 19, country: "PL", near: "PL" }, obce)).toBe("Poľsko");
  });
  it("farba podľa magnitúdy", () => {
    expect(quakeColor(1.2)).not.toBe(quakeColor(4.1));
    expect(quakeColor(5.5)).toBe(quakeColor(5));
  });
});

describe("quakesToNotify", () => {
  it("prah podľa krajiny a vek otrasu", async () => {
    const { quakesToNotify } = await import("./quake-push.server");
    const now = Date.parse("2026-12-15T12:00:00Z");
    const q = (
      id: string,
      mag: number,
      country: "SK" | "PL" | null,
      near: "SK" | "PL",
      ageMin = 10,
    ) => ({
      id,
      time: now - ageMin * 60_000,
      lat: 0,
      lon: 0,
      depth: 5,
      mag,
      magType: "",
      region: "",
      felt: false,
      country,
      near,
    });
    const out = quakesToNotify(
      [
        q("sk", 2.6, "SK", "SK"),
        q("sk-weak", 2.2, "SK", "SK"),
        q("pl-mine", 3.2, "PL", "PL"),
        q("pl", 3.6, "PL", "PL"),
        q("border", 2.5, null, "SK"),
        q("old", 4, "SK", "SK", 180),
      ],
      now,
    );
    expect(out.map((x) => x.id)).toEqual(["sk", "pl", "border"]);
  });
});
