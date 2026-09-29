import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ModelData } from "@/lib/regional-forecast.models";

export type RegionalForecastResult =
  | { ok: true; text: string; generatedAt: string }
  | { ok: false; error: string };

async function streamText(apiKey: string, system: string, user: string): Promise<string> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      instructions: system,
      input: user,
      stream: true,
      store: false,
      reasoning: { effort: "medium", summary: "auto" },
      include: ["reasoning.encrypted_content"],
    }),
  });
  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => "");
    let msg = "";
    try {
      msg = (JSON.parse(body) as { error?: { message?: string }; message?: string }).error?.message ?? "";
    } catch {
      /* ignore */
    }
    if (res.status === 402) throw new Error(msg || "Došli AI kredity. Doplň ich v nastaveniach pracovného priestoru.");
    if (res.status === 429) throw new Error("Príliš veľa požiadaviek na AI, skús to o chvíľu.");
    if (res.status === 403) throw new Error(msg || "AI služba odmietla požiadavku.");
    throw new Error(msg || `AI služba vrátila chybu ${res.status}.`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const ev = JSON.parse(data) as { type?: string; delta?: string; error?: { message?: string } };
        if (ev.type === "response.output_text.delta" && ev.delta) text += ev.delta;
        if (ev.type === "error" || ev.type === "response.failed") throw new Error(ev.error?.message ?? "AI zlyhala.");
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
  return text.trim();
}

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
