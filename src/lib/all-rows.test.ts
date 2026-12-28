import { describe, expect, it, vi } from "vitest";
import { allRows } from "./all-rows";

const table = Array.from({ length: 2345 }, (_, i) => i);
const page = (from: number, to: number) =>
  Promise.resolve({ data: table.slice(from, Math.min(to, from + 999) + 1), error: null });

describe("allRows", () => {
  it("načíta aj viac ako 1000 riadkov a nič nezopakuje", async () => {
    expect(await allRows(page)).toEqual(table);
  });
  it("skončí na strope a pri krátkej stránke sa už nepýta", async () => {
    expect(await allRows(page, 1500)).toHaveLength(1500);
    const short = vi.fn(async () => ({ data: [1, 2], error: null }));
    await allRows(short);
    expect(short).toHaveBeenCalledTimes(1);
  });
  it("chybu databázy nezamlčí", async () => {
    await expect(
      allRows(async () => ({ data: null, error: { message: "výpadok" } })),
    ).rejects.toThrow("výpadok");
  });
});
