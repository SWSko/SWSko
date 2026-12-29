import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data: local } = await supabase.auth.getSession();
    if (!local.session) throw redirect({ to: "/auth" });
    const { data, error } = await supabase.auth.getUser();
    if (data.user) return { user: data.user };
    // Výpadok siete nie je odhlásenie: stránka sa otvorí a práva aj tak overuje server.
    if (isAuthRetryableFetchError(error)) return { user: local.session.user };
    // Neplatné prihlásenie treba zahodiť, inak by nás /auth poslalo hneď späť.
    await supabase.auth.signOut({ scope: "local" });
    throw redirect({ to: "/auth" });
  },
  component: () => <Outlet />,
});
