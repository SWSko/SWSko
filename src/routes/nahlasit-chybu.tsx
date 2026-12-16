import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bug, CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitBugReport } from "@/lib/bug-reports.functions";

type Search = { z?: string };

export const Route = createFileRoute("/nahlasit-chybu")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    z: typeof search["z"] === "string" ? search["z"].slice(0, 500) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Nahlásiť chybu — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Našli ste na webe Severe Weather Slovakia chybu? Dajte nám vedieť, opravíme ju.",
      },
      { property: "og:url", content: "https://swsko.sk/nahlasit-chybu" },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/nahlasit-chybu" }],
  }),
  component: BugReportPage,
});

function BugReportPage() {
  const { z: from } = Route.useSearch();
  const submit = useServerFn(submitBugReport);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || message.trim().length < 5) return;
    setBusy(true);
    setError(null);
    try {
      await submit({ data: { message, email: email || null, page: from ?? null, website } });
      setDone(true);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      // chyby overenia prídu ako JSON zoznam – ukážeme len ľudský text
      const text = raw.startsWith("[") ? "Skontroluj prosím popis a e-mail." : raw;
      setError(text || "Hlásenie sa nepodarilo odoslať.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
        <Bug className="h-8 w-8 text-primary" aria-hidden />
        Nahlásiť chybu
      </h1>
      <p className="mt-3 text-muted-foreground">
        Niečo na webe nefunguje, zobrazuje zlé údaje alebo sa zle načítava? Napíš nám, čo sa stalo –
        chalani z SWS sa na to pozrú.
      </p>

      {done ? (
        <div className="mt-8 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" aria-hidden />
          <p className="mt-3 font-semibold">Ďakujeme, chybu sme dostali.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {email
              ? "Ak budeme potrebovať viac, ozveme sa ti na e-mail."
              : "Pozrieme sa na ňu čo najskôr."}
          </p>
          <Link
            to="/"
            className="mt-5 inline-block text-sm font-semibold text-primary hover:underline"
          >
            Späť na úvod
          </Link>
        </div>
      ) : (
        <form
          onSubmit={onSubmit}
          className="mt-8 space-y-5 rounded-2xl border border-border bg-card/60 p-6 sm:p-8"
        >
          <div className="space-y-2">
            <Label htmlFor="bug-message">Čo nefunguje?</Label>
            <Textarea
              id="bug-message"
              required
              rows={6}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Napr. Na mape bleskov sa mi v mobile nenačíta legenda…"
            />
            {from ? (
              <p className="text-xs text-muted-foreground">
                Stránka: <span className="font-mono">{from}</span>
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="bug-email">E-mail (voliteľné, ak chceš odpoveď)</Label>
            <Input
              id="bug-email"
              type="email"
              autoComplete="email"
              maxLength={200}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tvoj@email.sk"
            />
          </div>

          {/* skryté pole proti robotom */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="bug-website">Web</label>
            <input
              id="bug-website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <Button type="submit" disabled={busy || message.trim().length < 5}>
            {busy ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-2 h-4 w-4" />
            )}
            Odoslať
          </Button>
          <p className="text-xs text-muted-foreground">
            Uložíme popis, stránku a typ zariadenia (prehliadač). E-mail použijeme len na odpoveď.
          </p>
        </form>
      )}
    </div>
  );
}
