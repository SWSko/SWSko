import { createFileRoute } from "@tanstack/react-router";
import bcrypt from "bcryptjs";
import { z } from "zod";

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

        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("id, legacy_password_hash")
          .eq("id", authUser.id)
          .maybeSingle();

        if (!profile || !profile.legacy_password_hash) {
          return Response.json({ upgraded: false });
        }

        // Normalise $2y$ to $2a$ (bcryptjs handles $2a/$2b/$2y in recent versions but be safe)
        const hash = profile.legacy_password_hash.replace(/^\$2y\$/, "$2a$");
        const ok = await bcrypt.compare(password, hash);
        if (!ok) return Response.json({ upgraded: false }, { status: 200 });

        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(profile.id, {
          password,
        });
        if (updErr) {
          return Response.json({ upgraded: false, error: updErr.message }, { status: 500 });
        }

        await supabaseAdmin
          .from("profiles")
          .update({ legacy_password_hash: null })
          .eq("id", profile.id);

        return Response.json({ upgraded: true });
      },
    },
  },
});
