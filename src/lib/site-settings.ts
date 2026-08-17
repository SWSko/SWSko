import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type RadarSource = "shmu" | "rainviewer";

export const RADAR_SOURCE_KEY = "radar_source";

export async function fetchRadarSource(): Promise<RadarSource> {
  try {
    const { data } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", RADAR_SOURCE_KEY)
      .maybeSingle();
    return data?.value === "rainviewer" ? "rainviewer" : "shmu";
  } catch {
    return "shmu";
  }
}

export async function saveRadarSource(source: RadarSource): Promise<void> {
  const { error } = await supabase
    .from("site_settings")
    .upsert({ key: RADAR_SOURCE_KEY, value: source, updated_at: new Date().toISOString() });
  if (error) throw error;
}

/** Zdroj radaru nastavený adminom (predvolene SHMÚ). */
export function useRadarSource(): { source: RadarSource; loading: boolean } {
  const [source, setSource] = useState<RadarSource>("shmu");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancel = false;
    void fetchRadarSource().then((s) => {
      if (!cancel) {
        setSource(s);
        setLoading(false);
      }
    });
    return () => {
      cancel = true;
    };
  }, []);
  return { source, loading };
}
