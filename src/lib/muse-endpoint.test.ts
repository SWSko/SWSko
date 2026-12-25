import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const db = { rows: [] as Row[], flash: [] as Row[] };

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (table === "flash_news") {
        const q: Record<string, unknown> = {
          insert: async (r: Row) => (db.flash.push(r), { error: null }),
          limit: async () => ({ data: [] }),
        };
        for (const m of ["select", "eq", "gt"]) q[m] = () => q;
        return q;
      }
      return {
        select: (_: string, o?: { head?: boolean }) =>
          o?.head
            ? {
                eq: () => ({
                  gte: async () => ({
                    count: db.rows.filter((r) => r.author_name === "Muse").length,
                    error: null,
                  }),
                }),
              }
            : {
                eq: (_c: string, id: string) => ({
                  maybeSingle: async () => ({
                    data: db.rows.find((r) => r.id === id) ?? null,
                    error: null,
                  }),
                }),
              },
        insert: async (r: Row) => {
          if (db.rows.some((x) => x.slug === r.slug || x.id === r.id))
            return { error: { code: "23505", message: "duplicate" } };
          db.rows.push(r);
          return { error: null };
        },
      };
    },
  },
}));

const KEY = "test-kluc-".repeat(4);
const body = (n: number, extra: Row = {}) => ({
  title: "Silný vietor na horách",
  content: "V noci zosilnie vietor na horách. ".repeat(5),
  facebook_url: `https://www.facebook.com/x/posts/1000${n}`,
  ...extra,
});

async function post(data: unknown, key = KEY) {
  const { Route } = await import("@/routes/api/public/muse/articles");
  const server = (Route.options as unknown as { server: { handlers: Record<string, never> } })
    .server;
  const handler = server.handlers.POST as unknown as (c: { request: Request }) => Promise<Response>;
  return handler({
    request: new Request("https://swsko.sk/api/public/muse/articles", {
      method: "POST",
      headers: { authorization: `Bearer ${key}` },
      body: JSON.stringify(data),
    }),
  });
}

describe("vstup pre Muse", () => {
  beforeEach(() => {
    db.rows = [];
    db.flash = [];
    vi.stubEnv("MUSE_API_KEY", KEY);
    vi.stubEnv("MUSE_PUBLISH", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("bez správneho kľúča nič neuloží", async () => {
    expect((await post(body(1), "zly")).status).toBe(401);
    expect(db.rows).toHaveLength(0);
  });
  it("uloží koncept bez zverejnenia a flash správy", async () => {
    const res = await post(body(1, { status: "published" }));
    expect(res.status).toBe(201);
    expect(db.rows[0]).toMatchObject({ status: "draft", published_at: null, author_name: "Muse" });
    expect(db.flash).toHaveLength(0);
  });
  it("ten istý príspevok druhýkrát odmietne, rovnaký nadpis iného príspevku prijme", async () => {
    await post(body(1));
    expect((await post(body(1, { title: "Iný nadpis článku" }))).status).toBe(409);
    expect((await post(body(2))).status).toBe(201);
    expect(new Set(db.rows.map((r) => r.slug)).size).toBe(2);
  });
  it("dodrží denný limit", async () => {
    for (let i = 0; i < 10; i++) expect((await post(body(i))).status).toBe(201);
    expect((await post(body(10))).status).toBe(429);
  });
  it("nedostupný obrázok článok nezablokuje", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("x", { status: 403 })),
    );
    const res = await post(body(1, { image_url: "https://a.fbcdn.net/a.jpg" }));
    expect(res.status).toBe(201);
    expect((await res.json()).warning).toBeTruthy();
    expect(db.rows[0].image_url).toBeNull();
  });
  it("s MUSE_PUBLISH=1 zverejní a pridá flash správu", async () => {
    vi.stubEnv("MUSE_PUBLISH", "1");
    expect((await post(body(1))).status).toBe(201);
    expect(db.rows[0].status).toBe("published");
    expect(db.flash).toHaveLength(1);
  });
});
