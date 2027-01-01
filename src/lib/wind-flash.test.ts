import { describe, expect, it } from "vitest";
import { buildWindFlash, type FlashGust } from "./wind-flash";
import { refreshWindFlash } from "./wind.server";

const g = (name: string, okres: string, kmh: number, lon = 17.8, min = 0): FlashGust => ({
  name,
  okres,
  lon,
  gust: kmh / 3.6,
  measuredAt: `2027-01-01T19:${String(min).padStart(2, "0")}:00.000Z`,
});
const evening = [
  g("Piešťany", "Piešťany", 60, 17.83, 8),
  g("Malý Javorník", "Bratislava III", 64, 17.15, 11),
  g("Jaslovské Bohunice", "Trnava", 55, 17.67, 11),
  g("Chopok", "Liptovský Mikuláš", 114, 19.59, 3),
];

describe("buildWindFlash", () => {
  it("zhrnie silný vietor do jednej pokojnej správy", () => {
    expect(buildWindFlash(evening)).toEqual({
      message:
        "💨 Na západe Slovenska fúka silný vietor. Najsilnejšie nárazy za poslednú hodinu: Malý Javorník 64 km/h, Piešťany 60 km/h, Jaslovské Bohunice 55 km/h. Na horách Chopok 114 km/h.",
      severity: "info",
      measuredAt: "2027-01-01T19:11:00.000Z",
    });
  });

  it("pri dvoch okresoch, na horách ani pri slabom vetre správa nevznikne", () => {
    expect(buildWindFlash([...evening.slice(0, 2), evening[3]!])).toBeNull();
    expect(buildWindFlash([evening[3]!])).toBeNull();
    expect(buildWindFlash([g("A", "a", 50), g("B", "b", 50), g("C", "c", 50)])).toBeNull();
    expect(buildWindFlash([])).toBeNull();
  });

  it("viac staníc jedného okresu sa ráta raz", () => {
    expect(buildWindFlash([g("A", "x", 60), g("B", "x", 58), g("C", "x", 56)])).toBeNull();
  });

  it("čas správy je podľa posledného silného nárazu, nie podľa najsilnejšieho", () => {
    const f = buildWindFlash([...evening, g("Piešťany", "Piešťany", 56, 17.83, 40)]);
    expect(f?.measuredAt).toBe("2027-01-01T19:40:00.000Z");
    expect(f?.message).toContain("Piešťany 60 km/h");
  });

  it("nebezpečný vietor oznámi už v jednom okrese a podľa neho určí miesto", () => {
    const f = buildWindFlash([...evening, g("Košice, letisko", "Košice IV", 75, 21.2)]);
    expect(f?.severity).toBe("warning");
    expect(f?.message).toContain("💨 Na východe Slovenska fúka nebezpečný vietor.");
    expect(buildWindFlash([g("A", "a", 95, 19)])?.severity).toBe("danger");
  });
});

type Call = { table: string; op: string; arg?: unknown };
/** Minimálna náhrada databázy: vráti pripravené riadky a zapíše si zmeny. */
function fakeDb(tables: Record<string, unknown[]>) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const chain: Record<string, unknown> = {};
    for (const m of ["select", "gte", "gt", "eq", "order", "limit"]) chain[m] = () => chain;
    chain["in"] = (_c: string, ids: unknown) => {
      calls.push({ table, op: "delete", arg: ids });
      return chain;
    };
    chain["delete"] = () => chain;
    for (const op of ["insert", "update"])
      chain[op] = (arg: unknown) => {
        calls.push({ table, op, arg });
        return chain;
      };
    chain["then"] = (ok: (v: unknown) => unknown) => ok({ data: tables[table] ?? [], error: null });
    return chain;
  };
  return { db: { from } as unknown as Parameters<typeof refreshWindFlash>[0], calls };
}
const rows = evening.map((e) => ({
  station_name: e.name,
  okres: e.okres,
  lon: e.lon,
  gust: e.gust,
  measured_at: e.measuredAt,
}));

describe("refreshWindFlash", () => {
  it("prvýkrát správu vytvorí", async () => {
    const { db, calls } = fakeDb({ wind_gusts: rows });
    await refreshWindFlash(db);
    expect(calls.map((c) => c.op)).toEqual(["insert"]);
    expect(calls[0]?.arg).toMatchObject({ severity: "info", link: "/vietor", country: "SK" });
  });

  it("existujúcu prepíše, duplicitné zmaže a skrytú neodkryje", async () => {
    const { db, calls } = fakeDb({ wind_gusts: rows, flash_news: [{ id: "a" }, { id: "b" }] });
    await refreshWindFlash(db);
    expect(calls.map((c) => c.op)).toEqual(["delete", "update"]);
    expect(calls[0]?.arg).toEqual(["b"]);
    expect(calls[1]?.arg).not.toHaveProperty("is_active");
  });

  it("keď vietor zoslabne, správu stiahne", async () => {
    const { db, calls } = fakeDb({ flash_news: [{ id: "a" }] });
    await refreshWindFlash(db);
    expect(calls).toEqual([{ table: "flash_news", op: "delete", arg: ["a"] }]);
  });
});
