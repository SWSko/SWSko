import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HELP_GROUPS, HELP_TOPICS, helpForPath } from "./help";

describe("nápoveda k stránkam", () => {
  it("každá mapa a predpoveď má vlastnú nápovedu", () => {
    const id = (p: string, s = "") => helpForPath(p, s)?.id;
    expect(id("/")).toBe("uvod");
    expect(id("/radar")).toBe("radar");
    expect(id("/radar-europa")).toBe("radar-europa");
    expect(id("/pocasie")).toBe("teplota");
    expect(id("/pocasie/poprad")).toBe("okres");
    expect(id("/hlasenia")).toBe("hlasenia");
    expect(id("/hlasenia", "?zobrazit=sneh")).toBe("sneh");
    expect(id("/model-icon-eu")).toBe("mapy-modelov");
    expect(id("/deti/burka/kviz")).toBe("deti");
    expect(id("/deti/trieda")).toBe("ucitelky");
  });

  it("susedné krajiny majú tú istú tému bez slovenských ovládačov", () => {
    const cz = helpForPath("/cz/radar")!;
    expect(cz.id).toBe("radar");
    expect(cz.tips.some((t) => t.title.startsWith("CAPPI"))).toBe(false);
    expect(helpForPath("/cz")?.id).toBe("uvod");
    for (const p of ["", "/radar", "/zrazky", "/vietor", "/pocasie", "/blesky"])
      expect(helpForPath(`/hu${p}`)!.tips.length).toBeGreaterThanOrEqual(2);
  });

  it("v návode, administrácii a widgete sa otáznik neukáže, inde áno", () => {
    for (const p of ["/navod", "/admin", "/admin/mraz", "/widget/radar"])
      expect(helpForPath(p)).toBeNull();
    expect(helpForPath("/kontakt")?.id).toBe("web");
  });

  it("témy majú jedinečnú kotvu, skupinu a odkaz na existujúcu stránku", () => {
    const ids = HELP_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const files = [...readdirSync("src/routes"), ...readdirSync("src/routes/_authenticated")];
    for (const t of HELP_TOPICS) {
      expect(HELP_GROUPS.some((g) => g.id === t.group)).toBe(true);
      const name = t.to.split("?")[0]!.slice(1).replace("/", ".") || "index";
      expect(
        files.some((f) => f === `${name}.tsx` || f === `${name}.index.tsx`),
        t.to,
      ).toBe(true);
      expect(
        helpForPath(t.to.split("?")[0]!, t.to.includes("?") ? `?${t.to.split("?")[1]}` : "")?.id,
      ).toBe(t.id === "web" ? "uvod" : t.id);
    }
  });
});
