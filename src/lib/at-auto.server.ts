import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { StationReading } from "./station-types";
import { fetchTawesReadings } from "./tawes-current.server";
import { TAWES_STATIONS, AT_TEMP_MAX_ELEV } from "./tawes-stations";
import { detectForeignWeather, type ForeignAutoConfig } from "./foreign-auto.server";

const CONFIG: ForeignAutoConfig = {
  country: "AT",
  label: "AT",
  timeZone: "Europe/Vienna",
  maxElev: AT_TEMP_MAX_ELEV,
  stations: TAWES_STATIONS,
  fetchReadings: fetchTawesReadings,
};

/** Automatické javy pre Rakúsko z meraní GeoSphere (vietor a horúčava), raz za 30 minút. */
export function detectAtWeather(
  supabaseAdmin: SupabaseClient<Database>,
  input?: StationReading[],
): Promise<{ wind: number; frost: number; heat: number }> {
  return detectForeignWeather(CONFIG, supabaseAdmin, input);
}
