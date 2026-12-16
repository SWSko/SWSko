import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KIDS_TOPIC_SLUGS, ogImageName } from "@/lib/og-image";
import { KIDS_TOPICS } from "@/lib/kids-content";

/** Cesty všetkých verejných stránok podľa súborov v src/routes. */
function publicPaths(): string[] {
  const skip =
    /^(__root|README|robots|sitemap|api|\[\.\]well-known|_authenticated$|deti\.tsx$|aktuality\.tsx$|diskusia\.tsx$|encyklopedia\.tsx$|predpovede\.tsx$)/;
  const files = readdirSync("src/routes").filter((f) => f.endsWith(".tsx") && !skip.test(f));
  const auth = readdirSync("src/routes/_authenticated").filter(
    (f) => f.endsWith(".tsx") && f !== "route.tsx",
  );
  return [...files, ...auth].map((f) => {
    const p = f
      .replace(/\.tsx$/, "")
      .replace(/(^|\.)index$/, "")
      .split(".")
      .map((s) => (s === "$tema" ? "burka" : s.startsWith("$") ? "x" : s.replace(/_$/, "")))
      .join("/");
    return "/" + p;
  });
}

describe("og obrázky", () => {
  it("vyberie obrázok podľa sekcie", () => {
    expect(ogImageName("/")).toBe("default");
    expect(ogImageName("/radar")).toBe("radar");
    expect(ogImageName("/radar-europa")).toBe("radar-europa");
    expect(ogImageName("/hlasenia")).toBe("hlasenia");
    expect(ogImageName("/snehova-pokryvka")).toBe("sneh");
    expect(ogImageName("/cz")).toBe("cz");
    expect(ogImageName("/cz/radar")).toBe("cz-radar");
    expect(ogImageName("/hu/pocasie")).toBe("hu-teplota");
    expect(ogImageName("/predpovede/123")).toBe("predpovede");
    expect(ogImageName("/deti/burka")).toBe("deti-burka");
    expect(ogImageName("/deti/burka/kviz")).toBe("deti-burka-kviz");
    expect(ogImageName("/deti/duha/pracovny-list")).toBe("deti-duha-list");
    expect(ogImageName("/deti/kviz")).toBe("deti-kviz");
    expect(ogImageName("/gdpr")).toBe("gdpr");
    expect(ogImageName("/pocasie/zvolen")).toBe("okresy");
  });

  it("každá verejná podstránka má vlastný obrázok a ten existuje", () => {
    const paths = publicPaths();
    expect(paths.length).toBeGreaterThan(60);
    for (const p of paths) {
      const name = ogImageName(p);
      if (p !== "/") expect(name, p).not.toBe("default");
      expect(existsSync(`public/og/${name}.jpg`), `${p} → ${name}`).toBe(true);
    }
  });

  it("každá téma pre deti má obrázok témy, kvízu aj pracovného listu", () => {
    expect([...KIDS_TOPIC_SLUGS].sort()).toEqual(KIDS_TOPICS.map((t) => t.slug).sort());
    for (const t of KIDS_TOPIC_SLUGS)
      for (const sub of ["", "/kviz", "/pracovny-list"]) {
        const name = ogImageName(`/deti/${t}${sub}`);
        expect(existsSync(`public/og/${name}.jpg`), name).toBe(true);
      }
  });
});
