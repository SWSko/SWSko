import { createFileRoute } from "@tanstack/react-router";
import { Mail, Globe, MessageSquare } from "lucide-react";

export const Route = createFileRoute("/kontakt")({
  head: () => ({
    meta: [
      { title: "Kontakt — Severe Weather Slovakia" },
      { name: "description", content: "Kontaktné údaje na tím Severe Weather Slovakia." },
      { property: "og:title", content: "Kontakt — Severe Weather Slovakia" },
      { property: "og:description", content: "Ako nás môžete kontaktovať." },
    ],
  }),
  component: KontaktPage,
});

function KontaktPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Kontakt</h1>
      <p className="mt-3 text-muted-foreground">Sme komunitný projekt zameraný na počasie a extrémne javy na Slovensku.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <Mail className="h-5 w-5 text-primary" />
          <h2 className="mt-3 text-sm font-semibold">E-mail</h2>
          <a href="mailto:info@severeweather.sk" className="mt-1 block text-sm text-muted-foreground hover:text-foreground">info@severeweather.sk</a>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <Globe className="h-5 w-5 text-primary" />
          <h2 className="mt-3 text-sm font-semibold">Región</h2>
          <p className="mt-1 text-sm text-muted-foreground">Slovenská republika</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 sm:col-span-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          <h2 className="mt-3 text-sm font-semibold">Diskusia a hlásenia</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Radi uvítame vaše pozorovania a otázky priamo v sekcii <a href="/diskusia" className="text-primary hover:underline">Diskusia</a> alebo cez
            {" "}<a href="/hlasenia" className="text-primary hover:underline">Hlásenia</a>.
          </p>
        </div>
      </div>
    </div>
  );
}