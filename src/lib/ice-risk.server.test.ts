import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.hoisted(() => ({ send: vi.fn(), select: vi.fn(), temp: -1.2 }));
vi.mock("./lightning.server", () => ({
  loadDistricts: async () => [],
  resolveOkres: () => "Zvolen",
}));
vi.mock("./shmu-current.server", () => ({
  fetchShmuReadings: async () => [
    { id: "1", name: "Sliač", temp: push.temp, obsTime: new Date().toISOString(), lat: 48.65, lon: 19.15 }, // prettier-ignore
  ],
}));
vi.mock("./push-targeting.server", () => ({
  claimPushSlot: async () => true,
  selectSubscribers: push.select,
}));
vi.mock("./notifications.server", () => ({ sendPushToAll: push.send }));

import { ICE_TRIGGER_JAV } from "./ice-risk";
import { detectIceRisk } from "./ice-risk.server";

/** Falošná databáza: hlásenia (aj automatické), platné riziká a zápisy. */
function fakeAdmin(reports: Record<string, unknown>[], active: Record<string, unknown>[] = []) {
  const writes: Array<{ op: string; table: string; row: Record<string, unknown> }> = [];
  const admin = {
    from: (table: string) => {
      let types: string[] | null = null;
      let auto: unknown;
      let written = false;
      const q: Record<string, unknown> = {};
      for (const m of ["select", "or", "order", "limit", "gte"]) q[m] = () => q;
      q["eq"] = (col: string, v: unknown) => {
        if (col === "is_auto") auto = v;
        return q;
      };
      q["in"] = (_col: string, v: string[]) => {
        types = v;
        return q;
      };
      const rows = () =>
        types
          ? reports.filter((r) => types!.includes(r["typ_javu"] as string) && r["is_auto"] === auto)
          : active;
      for (const op of ["insert", "update", "upsert"])
        q[op] = (row: Record<string, unknown>) => {
          writes.push({ op, table, row });
          written = true;
          return q;
        };
      q["then"] = (ok: (v: unknown) => unknown) =>
        Promise.resolve({
          data: written ? [{ id: "new" }] : rows(),
          error: null,
        }).then(ok);
      return q;
    },
  };
  return { admin: admin as never, writes };
}

const report = (p: Record<string, unknown> = {}) => ({
  typ_javu: "Mrholenie",
  is_auto: false,
  okres: "Zvolen",
  lat: 48.6,
  lon: 19.1,
  lokalita: "Zvolen",
  created_at: new Date().toISOString(),
  author_id: "u1",
  ...p,
});

describe("vydanie rizika poľadovice", () => {
  beforeEach(() => {
    push.temp = -1.2;
    push.select.mockReset().mockResolvedValue([{ id: "s" }]);
    push.send.mockReset().mockResolvedValue({ sent: 1, removed: [] });
  });

  it("mrholenie pri mraze vydá riziko pre okres a jeden push", async () => {
    const { admin, writes } = fakeAdmin([report(), report()]);
    expect(await detectIceRisk(admin, "http://x")).toEqual({ reports: 2, issued: 1, sent: 1 });
    const row = writes.find((w) => w.op === "upsert")!.row;
    expect(row).toMatchObject({ typ_javu: "Riziko poľadovice", okres: "Zvolen", is_auto: true });
    expect(row["text_hlasenia"]).toContain("v celom okrese Zvolen – hlásené mrholenie a −1,2 °C");
  });
  it("dážď od človeka pri mraze vydá riziko aj push", async () => {
    const { admin, writes } = fakeAdmin([report({ typ_javu: "Dážď" })]);
    expect(await detectIceRisk(admin, "http://x")).toMatchObject({ issued: 1, sent: 1 });
    expect(writes.find((w) => w.op === "upsert")!.row["text_hlasenia"]).toContain(
      "– hlásený dážď a −1,2 °C",
    );
  });
  it.each(["Mrznúci dážď", "Zmrznutý dážď"])("%s vydá riziko aj tesne nad nulou", async (jav) => {
    push.temp = 0.4;
    const { admin, writes } = fakeAdmin([report({ typ_javu: jav })]);
    expect(await detectIceRisk(admin, "http://x")).toMatchObject({ issued: 1, sent: 1 });
    expect(writes.find((w) => w.op === "upsert")!.row["text_hlasenia"]).toContain(
      `– hlásený ${jav.toLowerCase()} a 0,4 °C`,
    );
  });
  it.each(ICE_TRIGGER_JAV)("automatické hlásenie %s nemá vplyv", async (typ_javu) => {
    const auto = report({ typ_javu, is_auto: true, author_id: null });
    const { admin, writes } = fakeAdmin([auto]);
    expect(await detectIceRisk(admin, "http://x")).toEqual({ reports: 0, issued: 0, sent: 0 });
    expect(writes).toEqual([]);
  });
  it("nad nulou nevydá nič", async () => {
    push.temp = 0.4;
    const { admin, writes } = fakeAdmin([report()]);
    expect((await detectIceRisk(admin, "http://x")).issued).toBe(0);
    expect(writes).toEqual([]);
  });
  it.each(ICE_TRIGGER_JAV)("%s od neprihláseného vydá riziko aj push", async (typ_javu) => {
    const { admin, writes } = fakeAdmin([report({ typ_javu, author_id: null })]);
    expect(await detectIceRisk(admin, "http://x")).toMatchObject({ issued: 1, sent: 1 });
    expect(writes.some((w) => w.table === "notifications")).toBe(true);
  });
  it("ďalšie mrholenie len predĺži platné riziko", async () => {
    const until = new Date(Date.now() + 60 * 60_000).toISOString();
    const { admin, writes } = fakeAdmin([report()], [{ id: "r", okres: "Zvolen", valid_until: until }]); // prettier-ignore
    expect((await detectIceRisk(admin, "http://x")).issued).toBe(0);
    expect(writes.map((w) => w.op)).toEqual(["update"]);
    expect(push.send).not.toHaveBeenCalled();
  });
});
