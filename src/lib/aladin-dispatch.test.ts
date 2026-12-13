import { describe, expect, it } from "vitest";
import { latestCompleteRun, parseDwdRuns, parseListing } from "./aladin-dispatch.server";

const row = (run: string, field: string, stamp: string) =>
  `<a href="ALADLAMB4opendata_${run}_${field}.grb.bz2">ALADLAMB4opendata_${run}_${field}.g..&gt;</a> ${stamp}            89613130\n`;

const listing =
  row("2026121000", "A", "10-Dec-2026 03:35") +
  row("2026121000", "B", "10-Dec-2026 03:40") +
  row("2026121100", "A", "11-Dec-2026 03:30") +
  row("2026121100", "B", "11-Dec-2026 03:38");

describe("aladin-dispatch", () => {
  it("spočíta súbory a najnovší čas behu", () => {
    const runs = parseListing(listing);
    expect(runs.get("2026121100")).toEqual({ count: 2, newest: Date.UTC(2026, 11, 11, 3, 38) });
  });

  it("vyberie najnovší úplný a usadený beh", () => {
    const runs = parseListing(listing);
    expect(latestCompleteRun(runs, Date.UTC(2026, 11, 11, 4, 0))).toBe("2026121100");
    // posledný súbor má len 5 min → ešte nie
    expect(latestCompleteRun(runs, Date.UTC(2026, 11, 11, 3, 43))).toBe("2026121000");
  });

  it("neúplný beh preskočí", () => {
    const runs = parseListing(listing + row("2026121106", "A", "11-Dec-2026 09:00"));
    expect(latestCompleteRun(runs, Date.UTC(2026, 11, 11, 12, 0))).toBe("2026121100");
  });

  it("ICON-EU: len hlavné behy od najnovšieho", () => {
    const html = ["2026-12-13T03", "2026-12-13T06", "2026-12-12T18", "2026-12-13T09"]
      .map((d) => `<a href="${d}%3A00/">${d}%3A00/</a>`)
      .join("\n");
    expect(parseDwdRuns(html)).toEqual(["2026121306", "2026121218"]);
  });
});
