import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { StationReading } from "./station-types";
import { fetchOmszReadings } from "./omsz-current.server";
import { OMSZ_STATIONS, HU_TEMP_MAX_ELEV } from "./hu-stations";
import { detectForeignWeather, type ForeignAutoConfig } from "./foreign-auto.server";

const CONFIG: ForeignAutoConfig = {
  country: "HU",
  label: "HU",
  timeZone: "Europe/Budapest",
  maxElev: HU_TEMP_MAX_ELEV,
  stations: OMSZ_STATIONS,
  fetchReadings: fetchOmszReadings,
};

/** Automatické javy pre Maďarsko z meraní HungaroMet (vietor a horúčava), raz za 30 minút. */
export function detectHuWeather(
  supabaseAdmin: SupabaseClient<Database>,
  input?: StationReading[],
): Promise<{ wind: number; frost: number; heat: number }> {
  return detectForeignWeather(CONFIG, supabaseAdmin, input);
}
