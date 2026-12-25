import { createFileRoute } from "@tanstack/react-router";
import { flashForPublishedArticle } from "@/lib/articles.functions";
import {
  articleIdForPost,
  fbPostKey,
  imageType,
  MUSE_AUTHOR,
  MUSE_DAILY_LIMIT,
  museArticleSchema,
  museStatus,
} from "@/lib/muse-article";
import { slugify } from "@/lib/supabase-helpers";
import { museAuthorized } from "@/lib/upload-token.server";

/**
 * Vstup pre AI agenta Muse: aktuality z našich príspevkov na Facebooku.
 * Kľúč MUSE_API_KEY (Lovable). Vie len pridať článok – nevie ho upraviť ani zmazať.
 * Ukladá koncepty; priamo zverejňuje až s MUSE_PUBLISH=1.
 *
 *   GET  → posledné články (aby agent vedel, čo už je hotové)
 *   POST → nový článok
 * Popis pre agenta: /api/public/muse/docs
 */
const BUCKET = "forecast-images";
const MAX_IMAGE = 8_000_000;

const fail = (status: number, error: string, extra: object = {}) =>
  Response.json({ error, ...extra }, { status });

/** Obrázok z Facebooku uložíme k nám, lebo jeho adresa časom prestane platiť. */
async function storeImage(url: string): Promise<string> {
  const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  if (res.status !== 200) throw new Error(`obrázok: HTTP ${res.status}`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_IMAGE)
    throw new Error("obrázok je priveľký");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > MAX_IMAGE) throw new Error("obrázok je priveľký");
  const type = imageType(bytes);
  if (!type) throw new Error("neznámy typ obrázka");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const path = `muse/${crypto.randomUUID()}.${type.ext}`;
  const store = supabaseAdmin.storage.from(BUCKET);
  const up = await store.upload(path, bytes, { contentType: type.mime });
  if (up.error) throw up.error;
  const signed = await store.createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signed.error) throw signed.error;
  return signed.data.signedUrl;
}

export const Route = createFileRoute("/api/public/muse/articles")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!museAuthorized(request)) return fail(401, "unauthorized");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("articles")
          .select("title, slug, status, created_at, facebook_post:fb_post_id")
          .or(`status.eq.published,author_name.eq.${MUSE_AUTHOR}`)
          .order("created_at", { ascending: false })
          .limit(50);
        if (error) return fail(500, "database error");
        return Response.json({ articles: data });
      },
      POST: async ({ request }) => {
        if (!museAuthorized(request)) return fail(401, "unauthorized");
        const parsed = museArticleSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success)
          return fail(400, "invalid input", {
            details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
          });
        const input = parsed.data;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const key = fbPostKey(input.facebook_url)!;
        const id = await articleIdForPost(key);
        const { data: done, error: doneError } = await supabaseAdmin
          .from("articles")
          .select("slug, status")
          .eq("id", id)
          .maybeSingle();
        if (doneError) return fail(500, "database error");
        if (done) return fail(409, "this Facebook post already has an article", done);

        const { count, error: countError } = await supabaseAdmin
          .from("articles")
          .select("id", { count: "exact", head: true })
          .eq("author_name", MUSE_AUTHOR)
          .gte("created_at", new Date(Date.now() - 24 * 3600_000).toISOString());
        if (countError) return fail(500, "database error");
        if ((count ?? 0) >= MUSE_DAILY_LIMIT)
          return fail(429, `daily limit of ${MUSE_DAILY_LIMIT} articles reached`);

        // Bez obrázka je článok stále použiteľný – agent dostane len varovanie.
        let image: string | null = null;
        let warning: string | undefined;
        if (input.image_url) {
          try {
            image = await storeImage(input.image_url);
          } catch (e) {
            console.error("muse image", e);
            warning = "article saved without the image (download failed)";
          }
        }

        const status = museStatus(process.env.MUSE_PUBLISH);
        const base = slugify(input.title).slice(0, 80) || "aktualita";
        for (const slug of [base, `${base}-${id.slice(0, 6)}`]) {
          const { error } = await supabaseAdmin.from("articles").insert({
            id,
            title: input.title,
            slug,
            perex: input.perex || null,
            content: input.content,
            image_url: image,
            fb_post_id: key,
            author_name: MUSE_AUTHOR,
            status,
            published_at: status === "published" ? new Date().toISOString() : null,
          });
          if (!error) {
            if (status === "published")
              await flashForPublishedArticle(supabaseAdmin, input.title, slug, null);
            return Response.json({ ok: true, status, slug, warning }, { status: 201 });
          }
          // 23505 = obsadená adresa článku → skúsime ju s príponou
          if (error.code !== "23505") {
            console.error("muse insert", error.message);
            return fail(500, "database error");
          }
        }
        return fail(409, "article already exists");
      },
    },
  },
});
