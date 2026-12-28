import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hailInputSchema, type HailReport } from "./hail";

type RoleClient = {
  rpc: (
    fn: "has_role",
    args: { _user_id: string; _role: "admin" | "moderator" },
  ) => PromiseLike<{ data: boolean | null }>;
};

/** Mapu krúp vidia a spravujú len admini a moderátori. */
async function requireStaff(context: { supabase: RoleClient; userId: string }) {
  const [admin, moderator] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "moderator" }),
  ]);
  if (!admin.data && !moderator.data) throw new Error("Nemáš oprávnenie.");
}

export const listHailReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HailReport[]> => {
    await requireStaff(context);
    const { loadHail } = await import("./hail.server");
    return loadHail();
  });

export const createHailReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => hailInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireStaff(context);
    const { saveHail } = await import("./hail.server");
    await saveHail(data);
    return { ok: true };
  });

/** Zmaže presne tie hlásenia, ktoré mal admin pred sebou (jedno alebo všetky). */
export const deleteHailReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z.object({ ids: z.array(z.string().uuid()).min(1).max(1000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireStaff(context);
    const { removeHail } = await import("./hail.server");
    // po častiach, aby adresa požiadavky nebola priveľmi dlhá
    let removed = 0;
    for (let i = 0; i < data.ids.length; i += 100)
      removed += await removeHail(data.ids.slice(i, i + 100));
    return { removed };
  });
