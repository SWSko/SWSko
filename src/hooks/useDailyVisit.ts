import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const ID_KEY = "sws.visitor.id";
const DAY_KEY = "sws.visitor.day";

function today(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });
}

function visitorId(): string {
  let id = localStorage.getItem(ID_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(ID_KEY, id);
  }
  return id;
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
