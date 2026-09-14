import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const UserSchema = z.object({
  old_id: z.number(),
  email: z.string().email(),
  username: z.string(),
  legacy_password_hash: z.string(),
  display_name: z.string().nullable().optional(),
  is_admin: z.boolean().optional(),
  legacy_data: z.record(z.string(), z.any()).optional(),
});

const BodySchema = z.object({
  secret: z.string(),
  users: z.array(UserSchema).max(50),
});

export const Route = createFileRoute("/api/public/migrate-users")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env.MIGRATION_SECRET;
        if (!expected) return new Response("Not configured", { status: 500 });

        let payload: unknown;
        try {
          payload = await request.json();
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }

        const parsed = BodySchema.safeParse(payload);
        if (!parsed.success) {
          return new Response(JSON.stringify({ error: parsed.error.flatten() }), { status: 400 });
        }
        if (parsed.data.secret !== expected) {
          return new Response("Unauthorized", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const results: Array<{
          old_id: number;
          email: string;
          status: string;
          error?: string;
          user_id?: string;
        }> = [];

        for (const u of parsed.data.users) {
          try {
            const randomPw = crypto.randomUUID() + crypto.randomUUID();
            const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
              email: u.email,
              password: randomPw,
              email_confirm: true,
              user_metadata: { legacy_migrated: true, old_id: u.old_id, username: u.username },
            });

            const userId = created?.user?.id;
            if (createErr || !userId) {
              const msg = createErr?.message ?? "unknown";
              if (/registered|exists|duplicate/i.test(msg)) {
                results.push({ old_id: u.old_id, email: u.email, status: "skipped_exists" });
              } else {
                results.push({ old_id: u.old_id, email: u.email, status: "error", error: msg });
              }
              continue;
            }

            const { error: profErr } = await supabaseAdmin.from("profiles").upsert(
              {
                id: userId,
                username: u.username,
                display_name: u.display_name ?? u.username,
                old_id: u.old_id,
                legacy_data: u.legacy_data ?? {},
              },
              { onConflict: "id" },
            );

            if (u.legacy_password_hash) {
              await supabaseAdmin
                .from("legacy_credentials")
                .upsert(
                  { user_id: userId, password_hash: u.legacy_password_hash },
                  { onConflict: "user_id" },
                );
            }


            if (profErr) {
              results.push({
                old_id: u.old_id,
                email: u.email,
                status: "profile_error",
                error: profErr.message,
                user_id: userId,
              });
              continue;
            }

            if (u.is_admin) {
              await supabaseAdmin
                .from("user_roles")
                .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
            }

            results.push({ old_id: u.old_id, email: u.email, status: "created", user_id: userId });
          } catch (e) {
            results.push({
              old_id: u.old_id,
              email: u.email,
              status: "error",
              error: (e as Error).message,
            });
          }
        }

        return new Response(JSON.stringify({ results }), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
