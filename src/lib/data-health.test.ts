import { describe, expect, it } from "vitest";
import { findIssues, nextState } from "./data-health";

const now = Date.parse("2026-12-28T12:00:00Z");
const ago = (h: number) => new Date(now - h * 3_600_000).toISOString();

describe("findIssues", () => {
  it("nájde neobnovené rekordy, hoci úloha beží", () => {
    const issues = findIssues(
      {
        latest: { stanice: ago(0.2), rekordy: ago(59) },
        jobs: [{ job: "station-records-rebuild", stale: false, failed: false }],
      },
      now,
    );
    expect(issues).toEqual([{ key: "rekordy", text: "Rekordy staníc: bez nových údajov 59 h" }]);
  });
  it("neznámy zdroj nehlási, prázdny áno", () => {
    expect(findIssues({ latest: { dennyZaznam: undefined, cz: null }, jobs: [] }, now)).toEqual([
      { key: "cz", text: "Merania staníc v Česku: žiadne údaje" },
    ]);
  });
  it("nebežiaca úloha sa nehlási dvakrát", () => {
    expect(
      findIssues({ latest: {}, jobs: [{ job: "x", stale: true, failed: true }] }, now),
    ).toHaveLength(1);
  });
});

describe("nextState", () => {
  const issue = [{ key: "stanice", text: "Merania" }];
  it("upozorní až na druhýkrát a potom raz za deň", () => {
    const a = nextState(null, issue, 12, now);
    expect(a.notify).toEqual([]);
    const b = nextState(a.state, issue, 12, now + 600_000);
    expect(b.notify).toEqual(["Merania"]);
    expect(nextState(b.state, issue, 12, now + 1_200_000).notify).toEqual([]);
    expect(nextState(b.state, issue, 12, now + 25 * 3_600_000).notify).toEqual(["Merania"]);
  });
  it("problém, ktorý zmizne a vráti sa, do dňa znova neposiela", () => {
    const step = 600_000;
    const a = nextState(null, issue, 12, now);
    const b = nextState(a.state, issue, 12, now + step);
    const gone = nextState(b.state, [], 12, now + 2 * step);
    expect(gone.state.open).toEqual({});
    const back = nextState(gone.state, issue, 12, now + 3 * step);
    expect(nextState(back.state, issue, 12, now + 4 * step).notify).toEqual([]);
    const later = now + 25 * 3_600_000;
    expect(nextState(back.state, issue, 12, later).notify).toEqual(["Merania"]);
  });
  it("v noci počká a po náprave problém zabudne", () => {
    const a = nextState(null, issue, 2, now);
    expect(nextState(a.state, issue, 3, now + 600_000).notify).toEqual([]);
    expect(nextState(a.state, [], 12, now).state.open).toEqual({});
  });
});
