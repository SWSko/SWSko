import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type CurrentUser = {
  id: string;
  email: string | null;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
};

/** Prihlásený používateľ + jeho profil (na predvyplnenie formulárov). */
export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let requestId = 0;

    async function load(uid: string | null, email: string | null) {
      const currentRequest = ++requestId;
      if (!uid) {
        if (mounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      // Prihlásenie je známe už z auth relácie. Nečakáme na profilový záznam,
      // pretože jeho pomalé alebo neúspešné načítanie nesmie zablokovať chránenú stránku.
      setUser({
        id: uid,
        email,
        displayName: null,
        username: null,
        avatarUrl: null,
      });
      setLoading(false);

      const { data } = await supabase
        .from("profiles")
        .select("display_name, username, avatar_url")
        .eq("id", uid)
        .maybeSingle();
      if (!mounted || currentRequest !== requestId) return;
      setUser({
        id: uid,
        email,
        displayName: data?.display_name ?? null,
        username: data?.username ?? null,
        avatarUrl: data?.avatar_url ?? null,
      });
    }

    supabase.auth.getUser().then(({ data }) => {
      load(data.user?.id ?? null, data.user?.email ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      load(session?.user?.id ?? null, session?.user?.email ?? null);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, loading, isAuthed: !!user };
}
