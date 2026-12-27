import { beforeEach, describe, expect, it, vi } from "vitest";
import { isDoubtful, NO_VOTES, withVote } from "./report-votes";

const mocks = vi.hoisted(() => ({ send: vi.fn(), claim: vi.fn() }));
vi.mock("./push-targeting.server", () => ({ claimPushSlot: mocks.claim }));
vi.mock("./notifications.server", () => ({ sendPushToAll: mocks.send }));

import { loadVotes, saveVote } from "./report-votes.server";

const ID = "11111111-1111-4111-8111-111111111111";
type Vote = { report_id: string; voter: string; vote: number };

/** Falošná databáza s hlasmi v pamäti. */
function fakeAdmin(votes: Vote[], ageMin = 5) {
  const report = {
    id: ID,
    typ_javu: "Krupobitie",
    lokalita: "Poprad",
    okres: "Poprad",
    country: "SK",
    created_at: new Date(Date.now() - ageMin * 60_000).toISOString(),
    valid_until: null,
  };
  const calls: string[] = [];
  const rows: Record<string, unknown[]> = {
    user_roles: [{ user_id: "admin1" }, { user_id: "admin1" }],
    push_subscriptions: [{ id: "s1", endpoint: "e", p256dh: "p", auth: "a" }],
  };
  const admin = {
    rpc: async (_name: string, { _voter }: { _voter: string }) => {
      const of = (n: number) => votes.filter((v) => v.vote === n).length;
      const mine = votes.find((v) => v.voter === _voter)?.vote ?? 0;
      return {
        data: votes.length ? [{ report_id: ID, likes: of(1), dislikes: of(-1), mine }] : [],
        error: null,
      };
    },
    from: (table: string) => {
      calls.push(table);
      let removing = false;
      const q: Record<string, unknown> = {
        select: () => q,
        maybeSingle: async () => ({ data: report, error: null }),
        delete: () => {
          removing = true;
          return q;
        },
        in: (col: string, v: string[]) => {
          if (table === "push_subscriptions" && col === "user_id") expect(v).toEqual(["admin1"]);
          return q;
        },
        eq: (col: string, v: string) => {
          if (removing && col === "voter") {
            const i = votes.findIndex((x) => x.voter === v);
            if (i >= 0) votes.splice(i, 1);
          }
          return q;
        },
        upsert: async (row: Vote) => {
          const old = votes.find((v) => v.voter === row.voter);
          if (old) old.vote = row.vote;
          else votes.push(row);
          return { error: null };
        },
        then: (ok: (v: unknown) => unknown) =>
          Promise.resolve({ data: rows[table] ?? [], error: null }).then(ok),
      };
      return q;
    },
  };
  return { admin: admin as never, calls };
}
const down = (n: number): Vote[] =>
  Array.from({ length: n }, (_, i) => ({ report_id: ID, voter: `a:${i}`, vote: -1 }));

describe("hlasy k hláseniam", () => {
  beforeEach(() => {
    mocks.claim.mockReset().mockResolvedValue(true);
    mocks.send.mockReset().mockResolvedValue({ sent: 1, removed: [] });
  });

  it("ťuknutie hlas pridá, prehodí a zruší", () => {
    const up = withVote(NO_VOTES, 1);
    expect(up).toEqual({ likes: 1, dislikes: 0, mine: 1 });
    expect(withVote(up, -1)).toEqual({ likes: 0, dislikes: 1, mine: -1 });
    expect(withVote(up, 1)).toEqual(NO_VOTES);
  });
  it("podozrivé je od troch palcov dole, ak prevyšujú palce hore", () => {
    expect(isDoubtful({ likes: 0, dislikes: 2 })).toBe(false);
    expect(isDoubtful({ likes: 0, dislikes: 3 })).toBe(true);
    expect(isDoubtful({ likes: 3, dislikes: 3 })).toBe(false);
  });
  it("tretí palec dole upozorní adminov, do verejného zvončeka nič nezapíše", async () => {
    const { admin, calls } = fakeAdmin(down(2));
    expect(await saveVote(admin, ID, "a:novy", -1)).toEqual({ likes: 0, dislikes: 3, mine: -1 });
    expect(mocks.claim).toHaveBeenCalledWith(admin, `report-doubt:${ID}`, 1440);
    expect(mocks.send.mock.calls[0]![1]).toMatchObject({
      title: "Možno falošné hlásenie: Krupobitie",
      url: "/hlasenia",
    });
    expect(calls).not.toContain("notifications");
  });
  it("za jedno hlásenie upozorní len raz", async () => {
    mocks.claim.mockResolvedValue(false);
    await saveVote(fakeAdmin(down(4)).admin, ID, "a:novy", -1);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("opakovaný hlas toho istého človeka sa neráta dvakrát", async () => {
    const { admin } = fakeAdmin(down(2));
    expect((await saveVote(admin, ID, "a:1", -1)).dislikes).toBe(2);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("palec hore a zrušenie hlasu nikoho neupozornia", async () => {
    const { admin } = fakeAdmin(down(4));
    await saveVote(admin, ID, "a:novy", 1);
    expect((await saveVote(admin, ID, "a:novy", 0)).likes).toBe(0);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("na skončené hlásenie sa hlasovať nedá", async () => {
    await expect(saveVote(fakeAdmin([], 60).admin, ID, "a:x", -1)).rejects.toThrow("neplatí");
  });
  it("kým databáza hlasovanie nepozná, vráti null", async () => {
    const admin = { rpc: async () => ({ data: null, error: { message: "missing" } }) };
    expect(await loadVotes(admin as never, "a:x")).toBeNull();
  });
});
