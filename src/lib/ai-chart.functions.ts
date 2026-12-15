import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  AI_CHART_MAX_HOURS,
  AI_CHART_MAX_STATIONS,
  AI_CHART_VARIABLES,
  AI_CHART_VARIABLE_IDS,
  parsePromptLocally,
  resolveSpec,
  type AiChartRow,
  type AiChartSpec,
} from "@/lib/ai-chart";
import { SHMU_STATIONS } from "@/lib/shmu-stations";

export type AiChartResult =
  | {
      ok: true;
      spec: AiChartSpec;
      rows: Record<number, AiChartRow[]>;
      end: string;
      source: "ai" | "local";
    }
  | { ok: false; error: string };

const num = z
  .union([z.number(), z.string()])
  .nullable()
  .optional()
  .transform((v) => (v == null || v === "" ? null : Number(v)));
const rowSchema = z.object({
  measured_at: z.string(),
  temp: num,
  wind: num,
  gust: num,
  pressure: num,
  humidity: num,
  rain: num,
  snow: num,
});

function systemPrompt(): string {
  const vars = AI_CHART_VARIABLE_IDS.map((id) => `- ${id}: ${AI_CHART_VARIABLES[id].label}`).join(
    "\n",
  );
  const names = SHMU_STATIONS.map((s) => s.name).join("; ");
  return [
    "Si pomocník meteorologického webu. Z požiadavky používateľa vyber, aký graf z meraní staníc SHMÚ nakresliť.",
    "Odpovedz IBA jedným JSON objektom bez ďalšieho textu v tvare:",
    '{"stations": ["presný názov zo zoznamu"], "variable": "id veličiny", "hours": číslo, "title": "krátky slovenský nadpis"}',
    `Veličiny (variable):\n${vars}`,
    `hours: obdobie do minulosti, 1 až ${AI_CHART_MAX_HOURS} (história siaha len ${AI_CHART_MAX_HOURS} h); ak nie je uvedené, 24.`,
    `stations: 1 až ${AI_CHART_MAX_STATIONS} názvy presne zo zoznamu; slovo „vietor“ bez „nárazov“ = wind.`,
    "Nadpis po slovensky, bez dátumu, napr. „Teplota vzduchu na Chopku za posledných 24 h“.",
    `Zoznam staníc: ${names}`,
  ].join("\n\n");
}

function parseAiJson(text: string): unknown {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

/** Zadanie textom → AI vyberie stanice/veličinu/obdobie → merania zo station_history. */
export const planAiChart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ prompt: z.string().trim().min(3).max(500) }).parse(input),
  )
  .handler(async ({ context, data }): Promise<AiChartResult> => {
    const [admin, moderator] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "moderator" }),
    ]);
    if (!admin.data && !moderator.data) return { ok: false, error: "Nemáš oprávnenie." };

    let spec: AiChartSpec | null = null;
    let source: "ai" | "local" = "ai";
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (apiKey) {
      try {
        const { streamText } = await import("@/lib/ai-gateway.server");
        const text = await streamText(apiKey, systemPrompt(), data.prompt, "low");
        const raw = parseAiJson(text);
        if (raw && typeof raw === "object") spec = resolveSpec(raw as Record<string, unknown>);
      } catch (e) {
        console.error("ai chart", e);
      }
    }
    if (!spec) {
      spec = parsePromptLocally(data.prompt);
      source = "local";
    }
    if (!spec)
      return { ok: false, error: "Nenašiel som stanicu. Napíš názov stanice SHMÚ, napr. Chopok." };

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const end = new Date();
      const since = new Date(end.getTime() - spec.hours * 3_600_000).toISOString();
      const rows: Record<number, AiChartRow[]> = {};
      await Promise.all(
        spec.stations.map(async (s) => {
          const { data: list, error } = await supabaseAdmin
            .from("station_history")
            .select("measured_at, temp, wind, gust, pressure, humidity, rain, snow")
            .eq("station_id", `shmu-${s.id}`)
            .gte("measured_at", since)
            .order("measured_at", { ascending: true })
            .limit(1000);
          if (error) throw error;
          rows[s.id] = z.array(rowSchema).parse(list ?? []) as AiChartRow[];
        }),
      );
      return { ok: true, spec, rows, end: end.toISOString(), source };
    } catch (e) {
      console.error("ai chart data", e);
      return { ok: false, error: "Merania sa nepodarilo načítať." };
    }
  });
