import { createServerFn } from "@tanstack/react-start";
import { createServerSupabaseClient } from "./supabase-helpers";
import { DISTRICT_CENTERS } from "@/lib/district-centers";
import {
  buildLightningBalance,
  type LightningBalance,
  type LightningDayRow,
} from "@/lib/lightning-balance";

const PAGE = 1000;

/** Verejné: denné súčty výbojov v slovenských okresoch za tento rok. */
export const getLightningBalance = createServerFn({ method: "GET" }).handler(
  async (): Promise<LightningBalance> => {
    const supabase = createServerSupabaseClient();
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });
    const names = DISTRICT_CENTERS.map((d) => d.name);
    const rows: LightningDayRow[] = [];
    for (let from = 0; from < 60_000; from += PAGE) {
      const { data, error } = await supabase
        .from("lightning_daily")
        .select("day, okres, strikes")
        .gte("day", `${today.slice(0, 4)}-01-01`)
        .in("okres", names)
        .order("day")
        .order("okres")
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < PAGE) break;
    }
    return buildLightningBalance(rows, today);
  },
);
