import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getProfile, updateProfile } from "@/lib/profiles.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { supabase } from "@/integrations/supabase/client";

const LS_KEY = "sws-favorite-stations";

/** Server fn s `requireSupabaseAuth` sa smie volať až keď máme platný token. */
async function hasAccessToken() {
  const { data } = await supabase.auth.getSession();
  return !!data.session?.access_token;
}

function readLocal(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(LS_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Obľúbené meteostanice. Pre prihláseného používateľa sa ukladajú do profilu
 * (a sú tak dostupné na každom zariadení), pre neprihláseného do prehliadača.
 */
export function useFavoriteStations() {
  const { user } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const saveProfile = useServerFn(updateProfile);
  const [ids, setIds] = useState<string[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    setIds(readLocal());
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancel = false;
    void (async () => {
      if (!(await hasAccessToken())) return;
      if (cancel) return;
      await fetchProfile()
        .then((p) => {
          if (cancel) return;
          const remote = p?.favorite_stations ?? [];
          const local = readLocal();
          const merged = remote.length ? remote : local;
          setIds(merged);
          localStorage.setItem(LS_KEY, JSON.stringify(merged));
          if (!remote.length && local.length) {
            void saveProfile({ data: { favorite_stations: local } }).catch(() => {});
          }
        })
        .catch(() => {});
    })();
    return () => {
      cancel = true;
    };
  }, [user, fetchProfile, saveProfile]);

  const toggle = useCallback(
    (id: string) => {
      setIds((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
        try {
          localStorage.setItem(LS_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        if (user) {
          void hasAccessToken().then((ok) => {
            if (ok) void saveProfile({ data: { favorite_stations: next } }).catch(() => {});
          });
        }
        return next;
      });
    },
    [user, saveProfile],
  );

  return { favorites: ids, toggle, isFavorite: (id: string) => ids.includes(id) };
}
