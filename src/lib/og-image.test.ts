import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ogImageName } from "@/lib/og-image";

describe("og obrázky", () => {
  it("vyberie obrázok podľa sekcie", () => {
    expect(ogImageName("/")).toBe("default");
    expect(ogImageName("/radar")).toBe("radar");
    expect(ogImageName("/radar-europa")).toBe("radar-europa");
    expect(ogImageName("/cz/radar")).toBe("radar");
    expect(ogImageName("/predpovede/123")).toBe("predpovede");
    expect(ogImageName("/predpoved-okresy")).toBe("okresy");
    expect(ogImageName("/deti")).toBe("deti");
    expect(ogImageName("/deti/burka")).toBe("deti-burka");
    expect(ogImageName("/deti/burka/kviz")).toBe("deti-burka");
    expect(ogImageName("/deti/kviz")).toBe("deti-kviz");
    expect(ogImageName("/deti/pre-ucitelky")).toBe("deti-ucitelky");
    expect(ogImageName("/profil")).toBe("default");
  });

  it("každý použitý obrázok existuje v public/og", () => {
    const paths = ["/", "/radar", "/radar-europa", "/druzica", "/pocasie", "/zrazky", "/vietor", "/blesky", "/hlasenia",
      "/predpovede", "/predpoved-okresy", "/snehova-pokryvka", "/vyskove-mapy", "/obloha", "/aktuality", "/encyklopedia",
      "/diskusia", "/deti", "/deti/kviz", "/deti/trieda", "/deti/pre-ucitelky",
      ...["oblaky", "dazd", "burka", "blesk", "krupy", "vietor", "sneh-mraz", "horucava", "hmla", "duha", "povodne"].map((t) => `/deti/${t}`)];
    for (const p of paths) expect(existsSync(`public/og/${ogImageName(p)}.jpg`), p).toBe(true);
  });
});
