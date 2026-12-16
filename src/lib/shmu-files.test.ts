import { afterEach, describe, expect, it, vi } from "vitest";
import { pickNewestPaths } from "./shmu-files.server";
import { fetchShmuReadings } from "./shmu-current.server";
import { fetchGustsWindow, fetchLatestGusts } from "./shmu-wind.server";

const NOW = Date.parse("2026-12-11T22:02:00Z");

/** Dnešný priečinok s plnými súbormi a jedným takmer prázdnym, včerajší so starými dátami. */
function mockShmu(today: Record<string, unknown[]>, yesterday: Record<string, unknown[]> = {}) {
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  vi.stubGlobal("fetch", async (input: unknown) => {
    const url = String(input);
    const files = url.includes("/20261211/") ? today : yesterday;
    if (url.endsWith("/")) {
      return new Response(
        Object.keys(files)
          .reverse()
          .map((f) => `<a href="${f}">x</a>`)
          .join(""),
      );
    }
    const name = url.slice(url.lastIndexOf("/") + 1);
    return new Response(JSON.stringify({ data: files[name] ?? [] }));
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("výber súborov SHMÚ", () => {
  it("berie najnovšie dnešné súbory skôr než včerajšie", () => {
    const paths = pickNewestPaths(
      [
        { folder: "20261211", files: ["aws1min-a.json", "aws1min-b.json", "aws1min-c.json"] },
        { folder: "20261210", files: ["aws1min-x.json", "aws1min-y.json", "aws1min-z.json"] },
      ],
      4,
    );
    expect(paths).toEqual([
      "/20261211/aws1min-c.json",
      "/20261211/aws1min-b.json",
      "/20261211/aws1min-a.json",
      "/20261210/aws1min-z.json",
    ]);
  });

  it("teplota: takmer prázdny posledný súbor neskryje ostatné stanice", async () => {
    mockShmu({
      "aws1min-22-50.json": [
        { ind_kli: 11816, minuta: "2026-12-11T21:47:00", t: 2.1 },
        { ind_kli: 11800, minuta: "2026-12-11T21:47:00", t: 1.0 },
      ],
      "aws1min-22-55.json": [{ ind_kli: 11800, minuta: "2026-12-11T21:52:00", t: 0.4 }],
    });
    const readings = await fetchShmuReadings();
    expect(readings.find((r) => r.id === "shmu-11800")?.temp).toBe(0.4);
    expect(readings.find((r) => r.id === "shmu-11816")?.temp).toBe(2.1);
  });

  it("vietor: okno 10 minút číta dnešné súbory, nie včerajšie", async () => {
    mockShmu(
      {
        "aws1min-22-55.json": [{ ind_kli: 11816, minuta: "2026-12-11T21:54:00", vie_max_rych: 12 }],
        "aws1min-23-00.json": [{ ind_kli: 11800, minuta: "2026-12-11T21:58:00", vie_max_rych: 7 }],
        "aws1min-23-05.json": [{ ind_kli: 11800, minuta: "2026-12-11T22:01:00", vie_max_rych: 5 }],
      },
      {
        "aws1min-23-50.json": [{ ind_kli: 11816, minuta: "2026-12-10T22:48:00", vie_max_rych: 30 }],
        "aws1min-23-55.json": [{ ind_kli: 11816, minuta: "2026-12-10T22:53:00", vie_max_rych: 30 }],
        "aws1min-23-59.json": [{ ind_kli: 11816, minuta: "2026-12-10T22:58:00", vie_max_rych: 30 }],
      },
    );
    const gusts = await fetchGustsWindow(10);
    expect(gusts.find((g) => g.stationId === 11816)?.gust).toBe(12);
    expect(gusts.find((g) => g.stationId === 11800)?.gust).toBe(7);
  });

  it("posledné nárazy: stanica chýbajúca v poslednom súbore ostáva zahrnutá", async () => {
    mockShmu({
      "aws1min-22-55.json": [{ ind_kli: 11816, minuta: "2026-12-11T21:54:00", vie_max_rych: 21 }],
      "aws1min-23-00.json": [{ ind_kli: 11800, minuta: "2026-12-11T21:58:00", vie_max_rych: 7 }],
    });
    const gusts = await fetchLatestGusts();
    expect(gusts.map((g) => g.stationId).sort()).toEqual([11800, 11816]);
  });
});
