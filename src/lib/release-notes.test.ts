import { describe, expect, it } from "vitest";
import { RELEASE_NOTES, releaseImageUrl, type ReleaseNote } from "./release-notes";
import { announceReleaseNotes, releaseContent, releasePerex } from "./release-notes.server";

const note = (id: string, area = "Mapy"): ReleaseNote => ({
  id,
  area,
  title: id,
  text: `Text ${id}.`,
});

/** Malá náhrada databázy: site_settings, categories a articles. */
function fakeDb(state: unknown = null) {
  const db = { state, articles: [] as Array<Record<string, unknown>> };
  const query = (data: unknown) => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data, error: null }) };
    return q;
  };
  const client = {
    from: (table: string) => ({
      ...query(table === "categories" ? { id: "c" } : db.state ? { value: db.state } : null),
      insert: async (row: Record<string, unknown>) => {
        if (db.articles.some((a) => a["slug"] === row["slug"])) return { error: { code: "23505" } };
        db.articles.push(row);
        return { error: null };
      },
      upsert: async (row: { value: unknown }) => {
        db.state = row.value;
        return { error: null };
      },
    }),
  };
  return { db, admin: client as unknown as Parameters<typeof announceReleaseNotes>[0] };
}
const at = (iso: string) => new Date(iso);

describe("novinky na webe", () => {
  it("prvý článok je hneď koncept, ďalšie vyjdú o 6:00 len s novými zápismi", async () => {
    const { db, admin } = fakeDb();
    const first = [note("a")];
    expect(await announceReleaseNotes(admin, at("2026-12-28T10:00:00Z"), first)).toBe("koncept");
    expect(db.articles[0]).toMatchObject({ status: "draft", published_at: null, category_id: "c" });

    const both = [note("b"), ...first];
    // v ten istý deň už nič, ani mimo šiestej hodiny
    expect(await announceReleaseNotes(admin, at("2026-12-28T11:00:00Z"), both)).toBeNull();
    expect(await announceReleaseNotes(admin, at("2026-12-29T04:50:00Z"), both)).toBeNull();
    expect(await announceReleaseNotes(admin, at("2026-12-29T07:00:00Z"), both)).toBeNull();
    // 5:00 UTC je v zime 6:00 u nás
    expect(await announceReleaseNotes(admin, at("2026-12-29T05:00:00Z"), both)).toBe("zverejnené");
    expect(db.articles[1]).toMatchObject({
      status: "published",
      image_url: "https://swsko.sk/api/public/og/novinky/2026-12-29.jpg?n=b",
      title: "Čo je nové na webe (29. 12. 2026)",
    });
    expect(db.articles[1]!["content"]).toContain("Text b.");
    expect(db.articles[1]!["content"]).not.toContain("Text a.");
    expect(await announceReleaseNotes(admin, at("2026-12-29T05:10:00Z"), both)).toBeNull();
    // bez nových zápisov článok nevznikne; v lete je 6:00 o 4:00 UTC
    expect(await announceReleaseNotes(admin, at("2026-12-30T05:00:00Z"), both)).toBeNull();
    const more = [note("c"), ...both];
    expect(await announceReleaseNotes(admin, at("2027-07-01T04:00:00Z"), more)).toBe("zverejnené");
    expect(db.articles).toHaveLength(3);
  });

  it("text drží časti webu pokope", () => {
    const list = [note("a", "Mapy"), note("b", "Hlásenia"), note("c", "Mapy")];
    expect(releaseContent(list).split("\n\n").slice(0, 3)).toEqual([
      "✅ Mapy: Text a.",
      "✅ Mapy: Text c.",
      "✅ Hlásenia: Text b.",
    ]);
    expect(releasePerex(list)).toContain("Mapy a Hlásenia.");
  });

  it("obrázok ukáže najviac štyri novinky, najprv z rôznych častí webu", () => {
    const list = [note("a"), note("b"), note("c", "Hlásenia"), note("d"), note("e", "Deti")];
    expect(releaseImageUrl("2026-12-29", list)).toBe(
      "https://swsko.sk/api/public/og/novinky/2026-12-29.jpg?n=a,c,e,b&more=1",
    );
    expect(releaseImageUrl("2026-12-29", list.slice(0, 2))).toMatch(/n=a,b$/);
  });

  it("zápisy majú jedinečné id s dátumom a nehovoria o správe webu", () => {
    const ids = RELEASE_NOTES.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const n of RELEASE_NOTES) {
      expect(n.id).toMatch(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/);
      expect(n.text).not.toMatch(/admin|moderátor|editor|workflow|databáz/i);
      expect(n.title.length).toBeLessThanOrEqual(32);
      expect(n.text.length).toBeLessThan(260);
    }
  });
});
