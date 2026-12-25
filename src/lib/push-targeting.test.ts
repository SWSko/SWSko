import { describe, expect, it, vi } from "vitest";
import { selectSubscribers, targetOkresy, watchedMorningOkresy } from "./push-targeting.server";
import { canonicalOkres, okresAtPoint } from "./place-okres";

type Profile = Record<string, unknown> & { id: string };

const BASE = {
  favorite_places: [],
  home_okres: null,
  home_country: "SK",
  notif_countries: ["SK"],
  notif_flash: true,
  notif_forecast: true,
  notif_article: true,
  notif_storm: true,
  notif_report: true,
  notif_storm_all: false,
  notif_wind: true,
  notif_rain_nowcast: true,
  notif_frost: false,
  quiet_hours_enabled: false,
  quiet_from: 22,
  quiet_to: 7,
  quiet_allow_severe: true,
};

/** Falošný supabase klient: odbery (id = user_id alebo „anon“) a profily. */
function fakeAdmin(profiles: Profile[], anon = true) {
  const subs = [
    ...profiles.map((p) => ({
      id: p.id,
      endpoint: `e-${p.id}`,
      p256dh: "",
      auth: "",
      user_id: p.id,
    })),
    ...(anon ? [{ id: "anon", endpoint: "e-anon", p256dh: "", auth: "", user_id: null }] : []),
  ];
  const rows = profiles.map((p) => ({ ...BASE, ...p }));
  const table = (name: string) => {
    const data = name === "push_subscriptions" ? subs : name === "user_roles" ? [] : rows;
    const q = {
      select: () => q,
      order: () => q,
      // filter podľa id ako skutočná databáza (dotazy idú po dávkach)
      in: (col: string, list: string[]) =>
        Promise.resolve({
          data: structuredClone(
            (data as Record<string, unknown>[]).filter((r) => list.includes(r[col] as string)),
          ),
          error: null,
        }),
      range: (from: number, to: number) =>
        Promise.resolve({ data: data.slice(from, to + 1), error: null }),
    };
    return q;
  };
  return { from: table } as never;
}

const ids = async (...args: Parameters<typeof selectSubscribers>) =>
  (await selectSubscribers(...args)).map((s) => s.id).sort();

describe("okresy miest", () => {
  it("zjednotí Košice-okolie zo zoznamu obcí", () => {
    expect(canonicalOkres("SK", "Košice-okolie")).toBe("Košice - okolie");
    expect(canonicalOkres("CZ", "Město Brno")).toBeNull();
  });
  it("určí okres v zahraničí podľa polohy", () => {
    expect(okresAtPoint("CZ", 49.195, 16.608)).toBe("Brno-město");
    expect(okresAtPoint("HU", 47.687, 17.635)).toBe("Győr-Moson-Sopron");
  });
});

describe("cielenie upozornení", () => {
  it("búrka: domov, obľúbené miesto (aj „Košice-okolie“) a susedné okresy", async () => {
    const admin = fakeAdmin([
      { id: "home", home_okres: "Žilina" },
      {
        id: "fav",
        favorite_places: [{ name: "Moldava nad Bodvou", okres: "Košice-okolie", country: "SK" }],
      },
      { id: "far", home_okres: "Senica" },
      { id: "off", home_okres: "Žilina", notif_storm: false },
      { id: "all", home_okres: "Senica", notif_storm_all: true },
      { id: "none" },
    ]);
    expect(await ids(admin, "storm", "Bytča")).toEqual(["all", "home", "none"]);
    expect(await ids(admin, "storm", "Gelnica")).toEqual(["all", "fav", "none"]);
  });

  it("mráz: len opt-in, len vlastné okresy bez susedov, nie anonym", async () => {
    const admin = fakeAdmin([
      { id: "in", home_okres: "Žilina", notif_frost: true },
      { id: "out", home_okres: "Žilina" },
      {
        id: "fav",
        notif_frost: true,
        favorite_places: [{ name: "Moldava nad Bodvou", okres: "Košice-okolie", country: "SK" }],
      },
    ]);
    expect(await ids(admin, "frost", "Žilina")).toEqual(["in"]);
    expect(await ids(admin, "frost", "Bytča")).toEqual([]);
    expect(await ids(admin, "frost", "Košice - okolie")).toEqual(["fav"]);
  });

  it("ranný súhrn: len opt-in a len domovský okres", async () => {
    const admin = fakeAdmin([
      { id: "in", home_okres: "Žilina", notif_morning: true },
      { id: "out", home_okres: "Žilina" },
      {
        id: "fav",
        home_okres: "Senica",
        notif_morning: true,
        favorite_places: [{ name: "Žilina", okres: "Žilina", country: "SK" }],
      },
    ]);
    expect(await ids(admin, "morning", "Žilina")).toEqual(["in"]);
    expect(await ids(admin, "morning", "Bytča")).toEqual([]);
    expect(await watchedMorningOkresy(admin)).toHaveLength(2);
  });

  it("blížiace sa zrážky: vlastné okresy; Upozornenie SWS aj susedia", async () => {
    const admin = fakeAdmin([
      { id: "home", home_okres: "Žilina" },
      { id: "off", home_okres: "Žilina", notif_rain_nowcast: false },
    ]);
    expect(await ids(admin, "nowcast", "Žilina")).toEqual(["home"]);
    expect(await ids(admin, "nowcast", "Bytča")).toEqual([]);
    expect(await ids(admin, "nowcast", "Bytča", { areaWarning: true, severe: true })).toEqual([
      "home",
    ]);
  });

  it("tiché hodiny: bežné upozornenie nie, najzávažnejšie podľa voľby", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T23:30:00Z")); // 0:30 v Bratislave
    const admin = fakeAdmin(
      [
        { id: "quiet", home_okres: "Žilina", quiet_hours_enabled: true },
        {
          id: "strict",
          home_okres: "Žilina",
          quiet_hours_enabled: true,
          quiet_allow_severe: false,
        },
      ],
      false,
    );
    expect(await ids(admin, "wind", "Žilina")).toEqual([]);
    expect(await ids(admin, "wind", "Žilina", { severe: true })).toEqual(["quiet"]);
    vi.useRealTimers();
  });

  it("hlásenie: autor nedostane push o vlastnom hlásení", async () => {
    const admin = fakeAdmin(
      [
        { id: "me", home_okres: "Žilina" },
        { id: "you", home_okres: "Žilina" },
      ],
      false,
    );
    expect(await ids(admin, "report", "Žilina", { excludeUserId: "me" })).toEqual(["you"]);
  });

  it("zahraničie: obľúbené miesto v Česku, nie domov v SR", async () => {
    const admin = fakeAdmin(
      [
        {
          id: "cz",
          home_okres: "Žilina",
          favorite_places: [{ name: "Brno", okres: "Brno-město", country: "CZ" }],
        },
        { id: "sk", home_okres: "Žilina" },
      ],
      false,
    );
    expect(await ids(admin, "wind", "Brno-město", { country: "CZ" })).toEqual(["cz"]);
  });

  it("neregistrovaný odber nedostane nič", async () => {
    const admin = fakeAdmin([]);
    for (const kind of ["flash", "forecast", "article", "storm", "report", "wind"] as const)
      expect(await ids(admin, kind, "Žilina")).toEqual([]);
  });

  it("redakčné upozornenia (flash) chodia všetkým registrovaným so zapnutou voľbou", async () => {
    const admin = fakeAdmin([{ id: "on" }, { id: "off", notif_flash: false }]);
    expect(await ids(admin, "flash")).toEqual(["on"]);
  });

  it("nad 1000 odberov dostanú upozornenie všetci (stránkovanie, dávky)", async () => {
    const many = Array.from({ length: 1234 }, (_, i) => ({
      id: `u${String(i).padStart(4, "0")}`,
      home_okres: "Žilina",
    }));
    const admin = fakeAdmin(many, false);
    expect((await ids(admin, "storm", "Žilina")).length).toBe(1234);
  });

  it("každý prepínač v profile vypne práve svoj typ", async () => {
    const cases = [
      ["notif_flash", "flash", undefined],
      ["notif_forecast", "forecast", undefined],
      ["notif_article", "article", undefined],
      ["notif_storm", "storm", "Žilina"],
      ["notif_report", "report", "Žilina"],
      ["notif_wind", "wind", "Žilina"],
      ["notif_rain_nowcast", "nowcast", "Žilina"],
    ] as const;
    for (const [col, kind, okres] of cases) {
      const admin = fakeAdmin(
        [
          { id: "on", home_okres: "Žilina", notif_frost: true },
          { id: "off", home_okres: "Žilina", notif_frost: true, [col]: false },
        ],
        false,
      );
      expect(await ids(admin, kind, okres)).toEqual(["on"]);
    }
  });

  it("vypnutá búrka nechodí ani s voľbou „Búrky z celého Slovenska“", async () => {
    const admin = fakeAdmin(
      [{ id: "x", home_okres: "Senica", notif_storm: false, notif_storm_all: true }],
      false,
    );
    expect(await ids(admin, "storm", "Žilina")).toEqual([]);
  });

  it("„Búrky z celého Slovenska“ neplatí pre zahraničie", async () => {
    const admin = fakeAdmin(
      [
        {
          id: "all",
          home_okres: "Senica",
          notif_storm_all: true,
          favorite_places: [{ name: "Brno", okres: "Brno-město", country: "CZ" }],
        },
      ],
      false,
    );
    expect(await ids(admin, "storm", "Praha", { country: "CZ", ignoreAllOkresy: true })).toEqual(
      [],
    );
    expect(
      await ids(admin, "storm", "Brno-město", { country: "CZ", ignoreAllOkresy: true }),
    ).toEqual(["all"]);
  });

  it("zahraničné upozornenie nepríde bez miesta v danej krajine", async () => {
    const admin = fakeAdmin([{ id: "sk", home_okres: "Žilina" }, { id: "nic" }], false);
    expect(await ids(admin, "wind", "Brno-město", { country: "CZ" })).toEqual([]);
  });

  it("tiché hodiny cez polnoc: 21:30 ešte chodí, 22:30 nie, 7:30 opäť chodí", async () => {
    const admin = fakeAdmin([{ id: "q", home_okres: "Žilina", quiet_hours_enabled: true }], false);
    vi.useFakeTimers();
    for (const [utc, expected] of [
      ["2026-12-08T20:30:00Z", ["q"]],
      ["2026-12-08T21:30:00Z", []],
      ["2026-12-09T06:30:00Z", ["q"]],
    ] as const) {
      vi.setSystemTime(new Date(utc));
      expect(await ids(admin, "storm", "Žilina")).toEqual(expected);
    }
    vi.useRealTimers();
  });

  it("mráz a zrážky nechodia počas tichých hodín, ak nie sú závažné", async () => {
    const admin = fakeAdmin(
      [{ id: "q", home_okres: "Žilina", notif_frost: true, quiet_hours_enabled: true }],
      false,
    );
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T02:00:00Z"));
    expect(await ids(admin, "frost", "Žilina")).toEqual([]);
    expect(await ids(admin, "nowcast", "Žilina")).toEqual([]);
    expect(await ids(admin, "nowcast", "Žilina", { severe: true })).toEqual(["q"]);
    vi.useRealTimers();
  });
});

describe("cielenie upozornení podľa miest", () => {
  it("obľúbené miesta na Slovensku zahŕňajú aj susedné okresy", () => {
    const okresy = targetOkresy("Bratislava I", ["Bytča", "Poprad"], "SK");
    // domov
    expect(okresy).toContain("bratislava i");
    // obľúbené miesto + jeho susedia
    for (const o of ["bytca", "povazska bystrica", "cadca", "zilina"]) expect(okresy).toContain(o);
    expect(okresy).toContain("poprad");
    expect(okresy).toContain("kezmarok");
  });
  it("bez domova stačia obľúbené miesta", () => {
    expect(targetOkresy("", ["Bytča"], "SK")).toContain("zilina");
  });
  it("mimo Slovenska bez susedov", () => {
    expect(targetOkresy("", ["Brno-město"], "CZ")).toEqual(["brno-mesto"]);
  });
});
