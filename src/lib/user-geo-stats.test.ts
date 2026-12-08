import { describe, expect, it } from "vitest";
import { activityScore, aggregateUserGeo, userOkres, type UserGeoInput } from "./user-geo-stats";

const NOW = Date.parse("2026-12-08T12:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

const user = (patch: Partial<UserGeoInput>): UserGeoInput => ({
  home_okres: null,
  favorite_places: [],
  created_at: ago(100),
  lastSignIn: null,
  hasPush: false,
  reports30: 0,
  ...patch,
});

describe("registrovaní používatelia podľa okresu", () => {
  it("okres berie z domova, inak z prvého obľúbeného miesta na Slovensku", () => {
    expect(userOkres({ home_okres: "Piešťany", favorite_places: [] })).toBe("Piešťany");
    expect(
      userOkres({ home_okres: null, favorite_places: [{ name: "Moldava", okres: "Košice-okolie" }] }),
    ).toBe("Košice - okolie");
    expect(
      userOkres({ home_okres: null, favorite_places: [{ name: "Brno", okres: "Brno-město", country: "CZ" }] }),
    ).toBeNull();
    expect(userOkres({ home_okres: "Gabikine koláče", favorite_places: [] })).toBeNull();
  });

  it("skóre aktivity: prihlásenie, upozornenia a hlásenia so stropom", () => {
    expect(activityScore({ lastSignIn: ago(2), hasPush: false, reports30: 0 }, NOW)).toBe(3);
    expect(activityScore({ lastSignIn: ago(20), hasPush: true, reports30: 0 }, NOW)).toBe(4);
    expect(activityScore({ lastSignIn: ago(60), hasPush: false, reports30: 4 }, NOW)).toBe(3);
    expect(activityScore({ lastSignIn: null, hasPush: false, reports30: 500 }, NOW)).toBe(5);
    expect(activityScore({ lastSignIn: ago(200), hasPush: false, reports30: 0 }, NOW)).toBe(0);
  });

  it("súhrn počíta okresy, aktívnych a ľudí bez okresu", () => {
    const stats = aggregateUserGeo(
      [
        user({ home_okres: "Trenčín", lastSignIn: ago(1), hasPush: true }),
        user({ home_okres: "Trenčín", lastSignIn: ago(200) }),
        user({ home_okres: "Trnava", reports30: 2, created_at: ago(5) }),
        user({ lastSignIn: ago(3) }),
      ],
      NOW,
    );
    expect(stats).toMatchObject({ total: 4, located: 3, new30: 1, active7: 2, active30: 3, push: 1, reports30: 2 });
    expect(stats.okresy).toHaveLength(79);
    expect(stats.okresy[0]).toMatchObject({ okres: "Trenčín", users: 2, active30: 1, push: 1, score: 5 });
    expect(stats.okresy[1]).toMatchObject({ okres: "Trnava", users: 1, active30: 1, reports30: 2, score: 1 });
  });
});
