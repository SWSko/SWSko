import { describe, expect, it } from "vitest";
import type { FeatureCollection } from "geojson";
import { SNOW_STOPS } from "@/lib/snow";
import {
  districtSnow,
  normalizeName,
  SNOW_BANDS,
  snowCountWord,
  snowImageDataLine,
  snowImageEmptyText,
  snowImageFilename,
  snowImageSubtitle,
  snowImageTopLabel,
  snowPlace,
  stationSnowImagePoints,
  withDistricts,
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
    expect(snowPlace(p({ lokalita: "Koliba", okres: "Bratislava IV" }))).toBe(
      "Koliba, okres Bratislava IV",
    );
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

  it("označí merania SHMÚ v názve súboru", () => {
    expect(snowImageFilename("shmu")).toMatch(/^sws-sneh-shmu-\d{8}-\d{4}\.png$/);
  });
});

describe("snowCountWord", () => {
  it("skloňuje hlásenia", () => {
    expect(snowCountWord("people", 0)).toBe("0 hlásení");
    expect(snowCountWord("people", 1)).toBe("1 hlásenie");
    expect(snowCountWord("people", 2)).toBe("2 hlásenia");
    expect(snowCountWord("people", 5)).toBe("5 hlásení");
  });

  it("skloňuje merania staníc SHMÚ", () => {
    expect(snowCountWord("shmu", 1)).toBe("1 meranie");
    expect(snowCountWord("shmu", 3)).toBe("3 merania");
    expect(snowCountWord("shmu", 12)).toBe("12 meraní");
  });
});

describe("snowImageSubtitle", () => {
  it("pre hlásenia uvádza 24-h hodiny", () => {
    expect(snowImageSubtitle("people", 2, p({ lokalita: "Koliba", depth: 4 }))).toBe(
      "2 hlásenia za posledných 24 h · najviac 4 cm (Koliba)",
    );
  });

  it("pre SHMÚ uvádza merania bez časového okna", () => {
    expect(snowImageSubtitle("shmu", 7, p({ lokalita: "Kojšovská hoľa", depth: 12 }))).toBe(
      "7 meraní · najviac 12 cm (Kojšovská hoľa)",
    );
  });

  it("bez bodu má len počet", () => {
    expect(snowImageSubtitle("shmu", 0, undefined)).toBe("0 meraní");
  });
});

describe("snowImageDataLine", () => {
  it("pre SHMÚ nesľubuje hlásenia ľudí", () => {
    expect(snowImageDataLine("shmu")).toBe("Dáta: SHMÚ, automatické meteostanice");
    expect(snowImageDataLine("people", "14:20")).toBe("Dáta: hlásenia ľudí cez SWS · 14:20");
  });
});

describe("snowImageTopLabel", () => {
  it("pre SHMÚ hovorí o staniciach", () => {
    expect(snowImageTopLabel("shmu", 7, 5)).toBe("TOP 5 staníc · 7 meraní (na mape 5)");
    expect(snowImageTopLabel("people", 3, 2)).toBe("TOP 5 miest · 3 hlásenia (na mape 2)");
  });
});

describe("snowImageEmptyText", () => {
  it("líši zdroj", () => {
    expect(snowImageEmptyText("shmu")).toBe(
      "Momentálne nie sú dostupné merania snehovej pokrývky.",
    );
    expect(snowImageEmptyText("people")).toBe("Zatiaľ nikto nenahlásil výšku snehu");
  });
});

describe("stationSnowImagePoints", () => {
  it("prevedie meranie stanice na bod obrázka", () => {
    const [pt] = stationSnowImagePoints([
      {
        id: "sts-1",
        name: "Kojšovská hoľa",
        lat: 48.78,
        lon: 20.83,
        depth: 11.6,
        obsTime: "2026-11-25T21:30:00Z",
      },
    ]);
    expect(pt).toMatchObject({
      id: "sts-1",
      lokalita: "Kojšovská hoľa",
      depth: 12,
      okres: null,
      created_at: "2026-11-25T21:30:00Z",
      note: "",
    });
  });
});

const SQUARE: FeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { name: "Testovný okres" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [16, 47],
            [22, 47],
            [22, 49],
            [16, 49],
            [16, 47],
          ],
        ],
      },
    },
  ],
};

describe("withDistricts", () => {
  it("doplní okres stanice podľa hraníc", () => {
    const [pt] = withDistricts([p({ lat: 48.7, lon: 19.7, okres: null })], SQUARE);
    expect(pt?.okres).toBe("Testovný okres");
  });

  it("nezmení bod, ktorý už okres má, ani bod mimo krajiny", () => {
    const [kept, outside] = withDistricts(
      [p({ okres: "Piešťany" }), p({ lat: 62, lon: 19.7, okres: null })],
      SQUARE,
    );
    expect(kept?.okres).toBe("Piešťany");
    expect(outside?.okres).toBeNull();
  });
});
