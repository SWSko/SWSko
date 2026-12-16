import { createFileRoute } from "@tanstack/react-router";
import bcrypt from "bcryptjs";
import { z } from "zod";

/** Obmedzenie hádania starých hesiel: zlé pokusy za posledných 15 minút. */
const WINDOW_MS = 15 * 60_000;
const MAX_PER_EMAIL = 5;
const MAX_PER_IP = 20;

type AttemptsTable = {
  from: (table: "legacy_login_attempts") => {
    select: (
      cols: string,
      opts: { count: "exact"; head: true },
    ) => {
      eq: (
        col: string,
        value: string,
      ) => {
        gte: (col: string, value: string) => PromiseLike<{ count: number | null; error: unknown }>;
      };
    };
    insert: (rows: Array<{ key: string }>) => PromiseLike<{ error: unknown }>;
    delete: () => { lt: (col: string, value: string) => PromiseLike<{ error: unknown }> };
  };
};

const Body = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const Route = createFileRoute("/api/public/legacy-login")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let payload: unknown;
        try {
          payload = await request.json();
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }
        const parsed = Body.safeParse(payload);
        if (!parsed.success) return new Response("Bad request", { status: 400 });

        const email = parsed.data.email.trim().toLowerCase();
        const password = parsed.data.password;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // tabuľka nie je v generovaných typoch (migrácia 0018)
        const attempts = (supabaseAdmin as unknown as AttemptsTable).from("legacy_login_attempts");
        const ip = (
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for") ??
          ""
        )
          .split(",")[0]!
          .trim();
        const keys = [`email:${email}`, ...(ip ? [`ip:${ip}`] : [])];
        const since = new Date(Date.now() - WINDOW_MS).toISOString();
        const counts = await Promise.all(
          keys.map((k) =>
            attempts
              .select("id", { count: "exact", head: true })
              .eq("key", k)
              .gte("created_at", since),
          ),
        );
        if (counts.some((c) => c.error)) {
          // bez tabuľky (migrácia ešte nebola spustená) prihlasovanie neblokujeme
          console.error("legacy-login attempts", counts.find((c) => c.error)?.error);
        } else if (
          (counts[0]?.count ?? 0) >= MAX_PER_EMAIL ||
          (counts[1]?.count ?? 0) >= MAX_PER_IP
        ) {
          return Response.json({ upgraded: false, error: "too_many_attempts" }, { status: 429 });
        }

        // Look up auth user by email, then fetch legacy hash from profiles.
        // The generated types only cover the `public` schema, so narrow the
        // admin client to the minimal shape needed for this auth lookup.
        const authSchema = supabaseAdmin as unknown as {
          schema: (name: string) => {
            from: (table: string) => {
              select: (cols: string) => {
                eq: (
                  col: string,
                  value: string,
                ) => { maybeSingle: () => Promise<{ data: { id: string } | null }> };
              };
            };
          };
        };
        const { data: authUser } = await authSchema
          .schema("auth")
          .from("users")
          .select("id")
          .eq("email", email)
          .maybeSingle();

        if (!authUser) return Response.json({ upgraded: false });

        const { data: legacy } = await supabaseAdmin
          .from("legacy_credentials")
          .select("user_id, password_hash")
          .eq("user_id", authUser.id)
          .maybeSingle();

        if (!legacy?.password_hash) {
          return Response.json({ upgraded: false });
        }

        // Normalise $2y$ to $2a$ (bcryptjs handles $2a/$2b/$2y in recent versions but be safe)
        const hash = legacy.password_hash.replace(/^\$2y\$/, "$2a$");
        const ok = await bcrypt.compare(password, hash);
        if (!ok) {
          await attempts.insert(keys.map((key) => ({ key })));
          // staré záznamy upratujeme priebežne
          await attempts.delete().lt("created_at", new Date(Date.now() - 86_400_000).toISOString());
          return Response.json({ upgraded: false }, { status: 200 });
        }

        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(legacy.user_id, {
          password,
        });
        if (updErr) {
          return Response.json({ upgraded: false, error: updErr.message }, { status: 500 });
        }

        await supabaseAdmin.from("legacy_credentials").delete().eq("user_id", legacy.user_id);

        return Response.json({ upgraded: true });
      },
    },
  },
});
