import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { visitorId } from "@/lib/visitor-id";

const DAY_KEY = "sws.visitor.day";

function today(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });
}

/** Zaznamená jednu unikátnu návštevu za deň (anonymné ID v prehliadači). */
export function useDailyVisit() {
  useEffect(() => {
    try {
      const day = today();
      if (localStorage.getItem(DAY_KEY) === day) return;
      const id = visitorId();
      void supabase.rpc("track_daily_visit", { _visitor: id }).then(({ error }) => {
        if (!error) localStorage.setItem(DAY_KEY, day);
      });
    } catch {
      /* súkromný režim bez localStorage — ignorujeme */
    }
  }, []);
}
