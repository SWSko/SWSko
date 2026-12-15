import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  AI_CHART_KIND_IDS,
  AI_CHART_KINDS,
  AI_CHART_MAX_HOURS,
  AI_CHART_MAX_STATIONS,
  AI_CHART_STAT_IDS,
  AI_CHART_STATS,
  AI_CHART_VARIABLES,
  AI_CHART_VARIABLE_IDS,
  aggregateStations,
  isStationsKind,
  parsePromptLocally,
  resolveSpec,
  type AiChartRow,
  type AiChartSpec,
  type AiChartVariable,
  type StationValue,
} from "@/lib/ai-chart";
import { SHMU_STATIONS } from "@/lib/shmu-stations";
import { isStaff } from "@/lib/staff-check";

export type AiChartPlan =
  { ok: true; spec: AiChartSpec; source: "ai" | "local" } | { ok: false; error: string };

export type AiChartData =
  | { ok: true; mode: "series"; rows: Record<number, AiChartRow[]>; end: string }
  | { ok: true; mode: "stations"; values: StationValue[]; end: string }
  | { ok: false; error: string };

const num = z
  .union([z.number(), z.string()])
  .nullable()
  .optional()
  .transform((v) => (v == null || v === "" ? null : Number(v)));
const rowSchema = z.object({
  station_id: z.string().optional(),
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
  const list = <T extends string>(ids: T[], label: (id: T) => string) =>
    ids.map((id) => `- ${id}: ${label(id)}`).join("\n");
  const names = SHMU_STATIONS.map((s) => s.name).join("; ");
  return [
    "Si pomocník meteorologického webu. Z požiadavky používateľa vyber, aký obrázok z meraní staníc SHMÚ nakresliť.",
    "Odpovedz IBA jedným JSON objektom bez ďalšieho textu v tvare:",
    '{"kind": "typ", "stations": ["presný názov zo zoznamu"], "variable": "id", "variable2": "id alebo null", "stat": "id", "hours": číslo, "top": číslo, "noMountains": false, "title": "krátky slovenský nadpis"}',
    `Typy obrázka (kind):\n${list(AI_CHART_KIND_IDS, (k) => AI_CHART_KINDS[k])}`,
    "line/area/bar: priebeh v čase na 1–4 staniciach. combo: dve veličiny (variable a variable2) na jednej stanici. ranking: zoradené stanice podľa hodnoty (top). map: hodnoty všetkých staníc na mape SR.",
    "Pri „najvyšší/najnižší/najsilnejší… na Slovensku“ bez konkrétnej stanice použi ranking; pri slove mapa použi map. Pri ranking/map nechaj stations prázdne.",
    `Veličiny (variable, variable2):\n${list(AI_CHART_VARIABLE_IDS, (v) => AI_CHART_VARIABLES[v].label)}`,
    `Štatistika pre ranking/map (stat):\n${list(AI_CHART_STAT_IDS, (s) => AI_CHART_STATS[s])}`,
    "Predvolene: zrážky sum, nárazy a vietor max, ostatné last (aktuálne). Nočné minimum teploty = stat min, hours 12.",
    `hours: obdobie do minulosti, 1 až ${AI_CHART_MAX_HOURS} (história siaha len ${AI_CHART_MAX_HOURS} h); ak nie je uvedené, 24.`,
    `stations: najviac ${AI_CHART_MAX_STATIONS} názvy presne zo zoznamu; slovo „vietor“ bez „nárazov“ = wind. top: 3–30, predvolene 15. noMountains: true, ak chce bez horských staníc.`,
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

/** Zadanie textom → AI vyberie typ obrázka, stanice, veličiny a obdobie. */
export const planAiChart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ prompt: z.string().trim().min(3).max(500) }).parse(input),
  )
  .handler(async ({ context, data }): Promise<AiChartPlan> => {
    if (!(await isStaff(context))) return { ok: false, error: "Nemáš oprávnenie." };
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
      return {
        ok: false,
        error:
          "Nenašiel som stanicu. Napíš názov stanice SHMÚ (napr. Chopok) alebo „mapa“ či „rebríček“.",
      };
    return { ok: true, spec, source };
  });

const variableEnum = z.enum(AI_CHART_VARIABLE_IDS as [AiChartVariable, ...AiChartVariable[]]);
const dataInput = z.object({
  kind: z.enum(AI_CHART_KIND_IDS as [AiChartSpec["kind"], ...AiChartSpec["kind"][]]),
  stations: z.array(z.number().int()).max(AI_CHART_MAX_STATIONS),
  variable: variableEnum,
  variable2: variableEnum.nullable(),
  stat: z.enum(AI_CHART_STAT_IDS as [AiChartSpec["stat"], ...AiChartSpec["stat"][]]),
  hours: z.number().int().min(1).max(AI_CHART_MAX_HOURS),
});

/** Stĺpce tabuľky potrebné pre veličinu. */
function columnsFor(v: AiChartVariable): string[] {
  if (v === "dew") return ["temp", "humidity"];
  return [v];
}

const PAGE = 1000;

/** Merania podľa zadania: časové grafy dostanú riadky staníc, mapa a rebríček hodnoty staníc. */
export const loadAiChartData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => dataInput.parse(input))
  .handler(async ({ context, data }): Promise<AiChartData> => {
    if (!(await isStaff(context))) return { ok: false, error: "Nemáš oprávnenie." };
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const end = new Date();
      const since = new Date(end.getTime() - data.hours * 3_600_000).toISOString();

      if (!isStationsKind(data.kind)) {
        const ids = data.stations.filter((id) => SHMU_STATIONS.some((s) => s.id === id));
        const rows: Record<number, AiChartRow[]> = {};
        await Promise.all(
          ids.map(async (id) => {
            const { data: list, error } = await supabaseAdmin
              .from("station_history")
              .select("measured_at, temp, wind, gust, pressure, humidity, rain, snow")
              .eq("station_id", `shmu-${id}`)
              .gte("measured_at", since)
              .order("measured_at", { ascending: true })
              .limit(PAGE);
            if (error) throw error;
            rows[id] = z.array(rowSchema).parse(list ?? []) as AiChartRow[];
          }),
        );
        return { ok: true, mode: "series", rows, end: end.toISOString() };
      }

      // všetky stanice: databáza vracia najviac 1000 riadkov naraz → po stránkach
      const cols = ["station_id", "measured_at", ...columnsFor(data.variable)].join(", ");
      const base = () =>
        supabaseAdmin
          .from("station_history")
          .select(cols)
          .like("station_id", "shmu-%")
          .gte("measured_at", since)
          .order("measured_at", { ascending: true })
          .order("id", { ascending: true });
      const { count, error: cErr } = await supabaseAdmin
        .from("station_history")
        .select("id", { count: "exact", head: true })
        .like("station_id", "shmu-%")
        .gte("measured_at", since);
      if (cErr) throw cErr;
      const pages = Math.min(40, Math.ceil((count ?? 0) / PAGE));
      const all: unknown[] = [];
      for (let i = 0; i < pages; i += 8) {
        const batch = await Promise.all(
          Array.from({ length: Math.min(8, pages - i) }, (_, j) =>
            base().range((i + j) * PAGE, (i + j + 1) * PAGE - 1),
          ),
        );
        for (const r of batch) {
          if (r.error) throw r.error;
          all.push(...(r.data ?? []));
        }
      }
      const byStation: Record<number, AiChartRow[]> = {};
      for (const raw of all) {
        const r = rowSchema.parse(raw);
        const id = Number(r.station_id?.replace(/^shmu-/, ""));
        if (!Number.isFinite(id)) continue;
        (byStation[id] ??= []).push(r as AiChartRow);
      }
      const values = aggregateStations(
        byStation,
        data.variable,
        data.stat,
        data.hours,
        end.getTime(),
      );
      return { ok: true, mode: "stations", values, end: end.toISOString() };
    } catch (e) {
      console.error("ai chart data", e);
      return { ok: false, error: "Merania sa nepodarilo načítať." };
    }
  });
