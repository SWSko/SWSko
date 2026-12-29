import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircleIcon, Loader2Icon } from "lucide-react";
import { authError } from "@/lib/user-errors";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, follow" },
      { property: "og:url", content: "https://swsko.sk/reset-password" },
      { title: "Zmena hesla | Severe Weather Slovakia" },
      { name: "description", content: "Nastav si nové heslo do komunity Severe Weather Slovakia." },
      { property: "og:title", content: "Zmena hesla | Severe Weather Slovakia" },
      {
        property: "og:description",
        content: "Nastav si nové heslo do komunity Severe Weather Slovakia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setReady(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Heslo musí mať aspoň 8 znakov.");
      return;
    }
    if (password !== confirm) {
      setError("Heslá sa nezhodujú.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      setTimeout(() => router.navigate({ to: "/profil", replace: true }), 1500);
    } catch (err) {
      setError(authError(err, "Heslo sa nepodarilo zmeniť. Skús to prosím znova."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8">
        <h1 className="text-2xl font-bold text-foreground">Nové heslo</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {ready
            ? "Zadaj si nové heslo k svojmu účtu."
            : "Otvor tento odkaz z e-mailu na obnovu hesla. Ak si ho ešte nedostal, požiadaj oň na prihlasovacej stránke."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-password">Nové heslo</Label>
            <Input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
              className="bg-background"
              placeholder="••••••••"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Zopakuj heslo</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={8}
              required
              className="bg-background"
              placeholder="••••••••"
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading || !ready}>
            {loading ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : null}
            Uložiť nové heslo
          </Button>
        </form>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
        {done && (
          <div className="mt-4 rounded-lg border border-accent/30 bg-accent/10 p-3 text-sm text-accent">
            Heslo bolo zmenené. Presmerúvame ťa na profil…
          </div>
        )}
      </div>
    </main>
  );
}
