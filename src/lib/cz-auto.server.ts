import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { StationReading } from "./station-types";
import { fetchChmiReadings } from "./chmi-current.server";
import { CHMI_STATIONS, CZ_TEMP_MAX_ELEV } from "./chmi-stations";
import { detectForeignWeather, type ForeignAutoConfig } from "./foreign-auto.server";

const CONFIG: ForeignAutoConfig = {
  country: "CZ",
  label: "ČR",
  timeZone: "Europe/Prague",
  maxElev: CZ_TEMP_MAX_ELEV,
  stations: CHMI_STATIONS,
  fetchReadings: fetchChmiReadings,
};

/** Automatické javy pre Česko z meraní ČHMÚ (vietor a horúčava), raz za 30 minút. */
export function detectCzWeather(
  supabaseAdmin: SupabaseClient<Database>,
  input?: StationReading[],
): Promise<{ wind: number; frost: number; heat: number }> {
  return detectForeignWeather(CONFIG, supabaseAdmin, input);
}
