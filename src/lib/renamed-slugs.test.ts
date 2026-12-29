import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { renamedEntrySlug } from "./renamed-slugs";

it("staré adresy hesiel vedú na tie isté nové ako v migrácii", () => {
  const sql = readFileSync("drizzle/migrations/0032_encyclopedia_slugs.sql", "utf8");
  const pairs = [...sql.matchAll(/\('([a-z])', '([a-z-]+)'\)/g)];
  expect(pairs).toHaveLength(7);
  for (const [, from, to] of pairs) expect(renamedEntrySlug(from!)).toBe(to);
  expect(renamedEntrySlug("namraza")).toBeNull();
  expect(renamedEntrySlug("constructor")).toBeNull();
});
