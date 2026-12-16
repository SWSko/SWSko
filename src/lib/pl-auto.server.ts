import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { StationReading } from "./station-types";
import { fetchImgwReadings } from "./imgw-current.server";
import { IMGW_STATIONS, PL_TEMP_MAX_ELEV } from "./pl-stations";
import { detectForeignWeather, type ForeignAutoConfig } from "./foreign-auto.server";

const CONFIG: ForeignAutoConfig = {
  country: "PL",
  label: "PL",
  timeZone: "Europe/Warsaw",
  maxElev: PL_TEMP_MAX_ELEV,
  stations: IMGW_STATIONS,
  fetchReadings: fetchImgwReadings,
};

/** Automatické javy pre Poľsko z meraní IMGW (vietor a horúčava), raz za 30 minút. */
export function detectPlWeather(
  supabaseAdmin: SupabaseClient<Database>,
  input?: StationReading[],
): Promise<{ wind: number; frost: number; heat: number }> {
  return detectForeignWeather(CONFIG, supabaseAdmin, input);
}
