import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ModelData } from "@/lib/regional-forecast.models";

export type RegionalForecastResult =
  | { ok: true; text: string; generatedAt: string }
  | { ok: false; error: string };

export const generateRegionalForecast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { models?: ModelData | null } | undefined) => {
    const models = input?.models ?? null;
    if (models && (!Array.isArray(models.points) || JSON.stringify(models).length > 400_000))
      throw new Error("Neplatné dáta modelov.");
    return { models };
  })
  .handler(async ({ context, data }): Promise<RegionalForecastResult> => {
    const [admin, moderator] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "moderator" }),
    ]);
    if (!admin.data && !moderator.data) return { ok: false, error: "Nemáš oprávnenie." };
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false, error: "Chýba konfigurácia AI." };
    try {
      const { buildRegionalForecastInput, buildPrompt } = await import("@/lib/regional-forecast.server");
      const { streamText } = await import("@/lib/ai-gateway.server");
      const input = await buildRegionalForecastInput(data.models);
      const { system, user } = buildPrompt(input);
      const text = await streamText(apiKey, system, user);
      if (!text) return { ok: false, error: "AI nevrátila žiadny text." };
      return { ok: true, text, generatedAt: new Date().toISOString() };
    } catch (e) {
      console.error("regional forecast", e);
      return { ok: false, error: e instanceof Error ? e.message : "Návrh sa nepodarilo vytvoriť." };
    }
  });
