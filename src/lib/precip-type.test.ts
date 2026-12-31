import { describe, expect, it } from "vitest";
import {
  freshTempPoints,
  kindColor,
  kindFromSnowLine,
  kindsByDistrict,
  kindsBySnowLine,
  localHourKey,
  precipKindOf,
  precipLabelKey,
  radarAlertText,
  stationAlertText,
} from "./precip-type";

describe("druh zrážok podľa teploty", () => {
  it("do 0,5 °C sneží, do 1,5 °C padá dážď so snehom, vyššie prší", () => {
    expect(precipKindOf(-3)).toBe("snow");
    expect(precipKindOf(0.5)).toBe("snow");
    expect(precipKindOf(0.6)).toBe("mixed");
    expect(precipKindOf(1.5)).toBe("mixed");
    expect(precipKindOf(1.6)).toBe("rain");
  });

  it("okres berie medián svojich staníc a hlási sneženie vo vyšších polohách", () => {
    const districtOf = (lat: number) => (lat > 49 ? "Poprad" : lat > 48.3 ? "Trnava" : null);
    const centers = [
      { name: "Poprad", lat: 49.05, lon: 20.3 },
      { name: "Trnava", lat: 48.4, lon: 17.6 },
      { name: "Senec", lat: 48.2, lon: 17.4 },
      { name: "Snina", lat: 47.0, lon: 22.2 },
    ];
    const kinds = kindsByDistrict(
      [
        { lat: 49.05, lon: 20.3, temp: 3 },
        { lat: 49.1, lon: 20.2, temp: 4 },
        { lat: 49.2, lon: 20.2, temp: -1 },
        { lat: 48.4, lon: 17.6, temp: -2 },
        { lat: 48.25, lon: 17.45, temp: 1.2 },
      ],
      districtOf,
      centers,
    );
    expect(kinds.get("Poprad")).toEqual({ kind: "rain", temp: 3, snowHigher: true });
    expect(kinds.get("Trnava")).toEqual({ kind: "snow", temp: -2, snowHigher: false });
    // okres bez stanice: najbližšia stanica do 25 km
    expect(kinds.get("Senec")).toEqual({ kind: "mixed", temp: 1.2, snowHigher: false });
    // príliš ďaleko od všetkých staníc – druh sa neurčuje
    expect(kinds.has("Snina")).toBe(false);
  });

  it("teplotu staníc prepočíta na výšku okresného mesta", () => {
    const kinds = kindsByDistrict(
      [{ lat: 49.4, lon: 19.3, temp: 0.4, alt: 1000 }],
      () => "Poprad",
      [{ name: "Poprad", lat: 49.05, lon: 20.3, elev: 600 }],
    );
    expect(kinds.get("Poprad")).toMatchObject({ kind: "rain", snowHigher: true });
  });

  it("staré merania a merania bez polohy sa nepoužijú", () => {
    const now = Date.parse("2026-12-13T12:00:00Z");
    const pts = freshTempPoints(
      [
        { lat: 48, lon: 17, temp: 1, obsTime: "2026-12-13T11:30:00Z" },
        { lat: 48, lon: 17, temp: 1, obsTime: "2026-12-13T09:00:00Z" },
        { temp: 1, obsTime: "2026-12-13T11:55:00Z" },
      ],
      now,
    );
    expect(pts).toEqual([{ lat: 48, lon: 17, temp: 1 }]);
  });

  it("popis spája intenzitu s druhom, bez teploty ostáva pri zrážkach", () => {
    expect(precipLabelKey(0, null)).toBe("map.precip.light");
    expect(precipLabelKey(3, null)).toBe("map.precip.heavyHail");
    expect(precipLabelKey(1, "rain")).toBe("map.precip.rain.moderate");
    expect(precipLabelKey(0, "snow")).toBe("map.precip.snow.light");
    // krúpy sa pri snežení ani daždi so snehom neuvádzajú
    expect(precipLabelKey(3, "snow")).toBe("map.precip.snow.heavy");
    expect(precipLabelKey(3, "mixed")).toBe("map.precip.mixed.heavy");
    expect(kindColor("snow", 3)).toBe(kindColor("snow", 2));
  });
});

describe("texty upozornení podľa druhu zrážok", () => {
  it("sneženie", () => {
    const t = radarAlertText("Poprad", 20, 32, { kind: "snow", temp: -2.2, snowHigher: false });
    expect(t.title).toBe("❄️ Blíži sa sneženie — Poprad");
    expect(t.body).toBe(
      "Podľa radaru SHMÚ má v okrese Poprad o približne 20 minút začať mierne sneženie. Teplota −2 °C.",
    );
  });

  it("dážď s poznámkou o snežení vyššie", () => {
    const t = radarAlertText("Žilina", 0, 22, { kind: "rain", temp: 3, snowHigher: true });
    expect(t.title).toBe("🌧️ Blíži sa dážď — Žilina");
    expect(t.body).toBe(
      "Podľa radaru SHMÚ v okrese Žilina práve začína slabý dážď. Vo vyšších polohách sneženie.",
    );
  });

  it("bez teploty ostáva pôvodné znenie", () => {
    const t = radarAlertText("Trnava", 15, 45, null);
    expect(t.title).toBe("Blížia sa zrážky — Trnava");
    expect(t.body).toBe(
      "Podľa radaru SHMÚ majú v okrese Trnava o približne 15 minút začať silné zrážky.",
    );
  });

  it("začiatok zrážok na stanici", () => {
    expect(
      stationAlertText("Zvolen", "Sliač", 0.4, { kind: "mixed", temp: 1.4, snowHigher: false }),
    ).toEqual({
      title: "🌨️ Začal dážď so snehom — Zvolen",
      body: "Stanica SHMÚ Sliač zaznamenala 0,4 mm za posledných 10 minút. Teplota 1 °C.",
    });
    expect(stationAlertText("Zvolen", "Sliač", 0.4, null).title).toBe("Začali zrážky — Zvolen");
  });
});

describe("druh zrážok podľa hranice sneženia ICON-EU", () => {
  it("nad hranicou sneží, do 200 m pod ňou dážď so snehom, nižšie dážď", () => {
    expect(kindFromSnowLine(700, 600)).toEqual({ kind: "snow", snowHigher: false });
    expect(kindFromSnowLine(450, 600)).toEqual({ kind: "mixed", snowHigher: false });
    expect(kindFromSnowLine(300, 600)).toEqual({ kind: "rain", snowHigher: true });
    expect(kindFromSnowLine(130, 900)).toEqual({ kind: "rain", snowHigher: false });
  });

  it("vyberie hodinu v miestnom čase a bez hranice nechá teploty staníc", () => {
    const at = Date.parse("2026-12-15T09:40:00Z"); // 10:40 v Bratislave
    expect(localHourKey(at)).toBe("2026-12-15T10:00");
    const hourly = {
      times: ["2026-12-15T09:00", "2026-12-15T10:00"],
      districts: { Poprad: { l: [900, 600] }, Trnava: { l: [null, null] } },
    };
    const fallback = new Map([["Trnava", { kind: "snow" as const, temp: -1, snowHigher: false }]]);
    const kinds = kindsBySnowLine(
      hourly,
      [
        { name: "Poprad", elev: 680 },
        { name: "Trnava", elev: 146 },
      ],
      at,
      fallback,
    );
    expect(kinds.get("Poprad")).toMatchObject({ kind: "snow", snowLine: 600 });
    expect(kinds.get("Trnava")).toEqual(fallback.get("Trnava"));
    // model hlási sneh, stanica v meste nameria 2,7 °C → dážď
    const warm = new Map([["Poprad", { kind: "rain" as const, temp: 2.7, snowHigher: false }]]);
    expect(
      kindsBySnowLine(hourly, [{ name: "Poprad", elev: 680 }], at, warm).get("Poprad"),
    ).toEqual({ kind: "rain", temp: 2.7, snowHigher: true });
    expect(kindsBySnowLine(hourly, [], Date.parse("2026-12-20T10:00:00Z"), fallback)).toBe(
      fallback,
    );
  });
});
