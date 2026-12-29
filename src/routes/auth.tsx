import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { logError } from "@/lib/log-error";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircleIcon, Loader2Icon } from "lucide-react";
import { getProfile } from "@/lib/profiles.functions";
import { afterLoginPath } from "@/lib/after-login";
import { authError } from "@/lib/user-errors";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, follow" },
      { property: "og:url", content: "https://swsko.sk/auth" },
      { title: "Prihlásenie | Severe Weather Slovakia" },
      {
        name: "description",
        content: "Prihlásenie alebo registrácia do komunity Severe Weather Slovakia.",
      },
      { property: "og:title", content: "Prihlásenie | Severe Weather Slovakia" },
      {
        property: "og:description",
        content: "Prihlásenie alebo registrácia do komunity Severe Weather Slovakia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const fetchProfile = useServerFn(getProfile);

  // Po prihlásení (heslom, cez Google alebo odkazom z e-mailu) ide nový účet na uvítanie, ostatní do profilu.
  useEffect(() => {
    let active = true;
    let leaving = false;
    const leave = (user: User) => {
      if (leaving) return;
      leaving = true;
      // až po dobehnutí udalosti – v nej sa na prihlásenie pýtať nesmie
      setTimeout(() => {
        void afterLoginPath(user, () => fetchProfile()).then((to) => {
          if (active) void router.navigate({ to, replace: true });
        });
      }, 0);
    };
    // neplatný odkaz z e-mailu sa vráti s chybou v adrese
    if (/error_code=otp_expired/.test(window.location.hash)) {
      setError("Odkaz z e-mailu už neplatí. Ak si účet potvrdil, prihlás sa.");
    }
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active && data.session) leave(data.session.user);
      })
      .catch(logError("AuthPage"));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) leave(session.user);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === "login") {
        let { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          // Try legacy password migration
          const res = await fetch("/api/public/legacy-login", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const data = await res.json().catch(() => ({}));
          if (data?.upgraded) {
            const retry = await supabase.auth.signInWithPassword({ email, password });
            error = retry.error;
          }
        }
        // presmeruje poslucháč prihlásenia vyššie
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (error) throw error;
        if (data.session) return;
        if (data.user && data.user.identities?.length === 0) {
          setMessage("Tento e-mail je už zaregistrovaný. Skús sa prihlásiť alebo si obnov heslo.");
        } else {
          setMessage(
            "Registrácia prebehla. Poslali sme ti potvrdzovací e-mail — klikni na odkaz v ňom a účet je hotový.",
          );
        }
      }
    } catch (err) {
      setError(
        authError(
          err,
          mode === "login"
            ? "Prihlásenie sa nepodarilo. Skús to prosím znova."
            : "Registrácia sa nepodarila. Skús to prosím znova.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setMessage(null);
    if (!email) {
      setError("Najprv zadaj svoj e-mail a potom klikni na „Zabudnuté heslo“.");
      return;
    }
    setResetting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setMessage("Poslali sme ti e-mail s odkazom na zmenu hesla.");
    } catch (err) {
      setError(authError(err, "E-mail sa nepodarilo odoslať. Skús to prosím znova."));
    } finally {
      setResetting(false);
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/auth`,
      });
      // chybu knižnica vráti, nevyhodí
      if (result.error) throw result.error;
      if (!result.redirected) setLoading(false);
    } catch (err) {
      setError(authError(err, "Prihlásenie cez Google sa nepodarilo. Skús to znova."));
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-glow">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-foreground">Vitaj späť</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Prihlás sa alebo si vytvor účet v komunitnej časti.
          </p>
        </div>

        <Tabs value={mode} onValueChange={(v) => setMode(v as "login" | "register")}>
          <TabsList className="grid w-full grid-cols-2 bg-background">
            <TabsTrigger value="login">Prihlásenie</TabsTrigger>
            <TabsTrigger value="register">Registrácia</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form onSubmit={handleEmailSubmit} className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="tvoj@email.sk"
                  className="bg-background"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Heslo</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="bg-background"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : null}
                Prihlásiť sa
              </Button>
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={resetting}
                className="w-full text-center text-xs text-muted-foreground hover:text-accent hover:underline"
              >
                {resetting ? "Odosielam…" : "Zabudnuté heslo?"}
              </button>
            </form>
          </TabsContent>

          <TabsContent value="register">
            <form onSubmit={handleEmailSubmit} className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="tvoj@email.sk"
                  className="bg-background"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Heslo</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="••••••••"
                  className="bg-background"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : null}
                Vytvoriť účet
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-surface px-2 text-muted-foreground">alebo</span>
          </div>
        </div>

        <Button
          variant="outline"
          className="w-full"
          onClick={handleGoogleSignIn}
          disabled={loading}
        >
          Prihlásiť sa cez Google
        </Button>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-lg border border-accent/30 bg-accent/10 p-3 text-sm text-accent">
            {message}
          </div>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Pokračovaním súhlasíš s{" "}
          <Link to="/podmienky" className="text-accent hover:underline">
            podmienkami používania
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
