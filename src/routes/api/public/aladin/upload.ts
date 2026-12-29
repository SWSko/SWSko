import { createFileRoute } from "@tanstack/react-router";
import { uploadAuthorized } from "@/lib/upload-token.server";

/**
 * Príjem máp ALADIN (scripts/aladin) a mriežok výškových máp (scripts/upper)
 * z GitHub Actions do bucketu „aladin“.
 * Chránené tokenom ALADIN_UPLOAD_TOKEN (rovnaký v Lovable aj v GitHub secrets).
 *
 *   GET  ?path=…               → manifest latest.json / upper/latest.json / aladin-upper/latest.json / icon-eu…/latest.json (alebo null)
 *   PUT  ?path=…               → nahrá jeden súbor (telo = obsah)
 *   POST {action:"init"}       → vytvorí verejný bucket, ak chýba
 *   POST {action:"delete", paths:[…]} → zmaže súbory starého behu
 */
const BUCKET = "aladin";
/** Modely DWD (scripts/icon) – každý má vlastný priečinok s latest.json a runs/. */
const DWD_PREFIXES = [
  "icon-eu",
  "icon-eu-upper",
  "icon-upper",
  "ecmwf-upper",
  "icon-d2",
  "icon-d2-ruc",
  "icon-eu-eps",
  "icon",
  "aicon",
  "icon-art-eu",
];
const FRAME = new RegExp(
  `^((aladin-upper|${DWD_PREFIXES.join("|")})/)?runs/\\d{10}/[a-z0-9_]{1,20}/\\d{3}(_v)?\\.png$`,
);
/** Výškové mapy: meta modelu a staré 1° súbory (prepisujú sa). */
const UPPER = /^upper\/(gfs|ecmwf|icon)(-(850|700|500))?\.json$/;
/** Snímky behu výškových máp (nemenia sa, starý beh skript zmaže). */
const UPPER_FRAME = /^upper\/runs\/(gfs|ecmwf|icon)\/\d{10}\/(850|700|500)_\d{3}\.json$/;
const MANIFESTS = new Set([
  "latest.json",
  "upper/latest.json",
  "aladin-upper/latest.json",
  ...DWD_PREFIXES.map((p) => `${p}/latest.json`),
]);
const DISTRICTS = new Set([
  "districts.json",
  ...["icon-eu", "icon", "aicon"].map((p) => `${p}/districts.json`),
]);
/** Archív okresných dát po behoch (spätné vyhodnotenie predpovedí; server ich drží 3 dni). */
const DISTRICTS_ARCHIVE = /^((icon-eu|icon|aicon)\/)?districts\/\d{10}\.json$/;
/** Predpoveď pre obce, jeden súbor na okres (každý beh ho prepíše). */
const OBCE = /^(icon-eu\/)?obce\/[a-z0-9-]{2,40}\.json$/;

const authorized = uploadAuthorized;

const deny = () => Response.json({ error: "unauthorized" }, { status: 401 });

export const Route = createFileRoute("/api/public/aladin/upload")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!authorized(request)) return deny();
        const path = new URL(request.url).searchParams.get("path") ?? "latest.json";
        if (!MANIFESTS.has(path)) return Response.json({ error: "bad path" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin.storage.from(BUCKET).download(path);
        return Response.json(data ? JSON.parse(await data.text()) : null);
      },
      PUT: async ({ request }) => {
        if (!authorized(request)) return deny();
        const path = new URL(request.url).searchParams.get("path") ?? "";
        const isManifest = MANIFESTS.has(path);
        const isFrame = UPPER_FRAME.test(path);
        const isJson =
          isManifest ||
          isFrame ||
          DISTRICTS.has(path) ||
          DISTRICTS_ARCHIVE.test(path) ||
          OBCE.test(path) ||
          UPPER.test(path);
        if (!isJson && !FRAME.test(path))
          return Response.json({ error: "bad path" }, { status: 400 });
        const body = await request.arrayBuffer();
        if (!body.byteLength || body.byteLength > 2_000_000)
          return Response.json({ error: "bad size" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.storage.from(BUCKET).upload(path, body, {
          upsert: true,
          contentType: isJson ? "application/json" : "image/png",
          // snímky behu sa nemenia; manifest a mriežky výškových máp sa prepisujú
          cacheControl: isManifest ? "60" : isJson && !isFrame ? "300" : "604800",
        });
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ ok: true });
      },
      POST: async ({ request }) => {
        if (!authorized(request)) return deny();
        const body = (await request.json().catch(() => null)) as {
          action?: string;
          paths?: unknown;
        } | null;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        if (body?.action === "init") {
          const { error } = await supabaseAdmin.storage.createBucket(BUCKET, {
            public: true,
            fileSizeLimit: 2_000_000,
            allowedMimeTypes: ["image/png", "application/json"],
          });
          if (error && !/exist/i.test(error.message))
            return Response.json({ error: error.message }, { status: 500 });
          return Response.json({ ok: true });
        }
        if (body?.action === "delete" && Array.isArray(body.paths)) {
          const paths = body.paths.filter(
            (p): p is string => typeof p === "string" && (FRAME.test(p) || UPPER_FRAME.test(p)),
          );
          if (paths.length > 1000) return Response.json({ error: "too many" }, { status: 400 });
          if (paths.length) {
            const { error } = await supabaseAdmin.storage.from(BUCKET).remove(paths);
            if (error) return Response.json({ error: error.message }, { status: 500 });
          }
          return Response.json({ ok: true, deleted: paths.length });
        }
        return Response.json({ error: "bad action" }, { status: 400 });
      },
    },
  },
});
