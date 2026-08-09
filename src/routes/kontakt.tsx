import { createFileRoute } from "@tanstack/react-router";
import { Facebook, Instagram, Mail, Landmark, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { sendContactMessage } from "@/lib/contact.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";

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
  const { user } = useCurrentUser();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName((v) => v || user.displayName || user.username || "");
    setEmail((v) => v || user.email || "");
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Vyplňte prosím všetky polia.");
      return;
    }
    setSending(true);
    try {
      await sendContactMessage({ data: { name, email, message } });
      toast.success("Správa bola odoslaná. Ďakujeme!");
      setName(user?.displayName || user?.username || "");
      setEmail(user?.email || "");
      setMessage("");
    } catch (err) {
      console.error(err);
      toast.error("Správu sa nepodarilo odoslať. Skúste to prosím neskôr.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Kontakt</h1>
      <p className="mt-3 text-muted-foreground">
        Sme komunitný projekt zameraný na počasie a extrémne javy na Slovensku.
      </p>

      <div className="mt-8 rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
        <h2 className="text-center text-xl font-bold">Kontaktné údaje</h2>
        <div className="mx-auto mt-3 h-px w-full max-w-md bg-border" />
        <ul className="mt-6 space-y-3">
          <li>
            <a
              href="https://www.facebook.com/severeweatherslovakia"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-xl border border-border bg-background/40 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent/40"
            >
              <Facebook className="h-5 w-5 shrink-0 text-primary" />
              Severe Weather Slovakia o.z.
            </a>
          </li>
          <li>
            <a
              href="https://www.instagram.com/severe_weather_slovakia/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-xl border border-border bg-background/40 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent/40"
            >
              <Instagram className="h-5 w-5 shrink-0 text-primary" />
              Severe_weather_slovakia
            </a>
          </li>
          <li>
            <a
              href="mailto:info@swsko.sk"
              className="flex items-center gap-4 rounded-xl border border-border bg-background/40 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent/40"
            >
              <Mail className="h-5 w-5 shrink-0 text-primary" />
              info@swsko.sk
            </a>
          </li>
          <li className="flex items-center gap-4 rounded-xl border border-dashed border-border bg-background/40 px-4 py-3 text-sm text-muted-foreground">
            <Landmark className="h-5 w-5 shrink-0 text-primary" />
            Bankové spojenie: SK71 0900 0000 0051 6370 1963
          </li>
        </ul>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-8 rounded-2xl border border-border bg-card/60 p-6 sm:p-8"
      >
        <h2 className="text-xl font-bold">Kontaktuj nás</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Napíšte nám správu — odpovieme na uvedenú e-mailovú adresu.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-foreground">Meno</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={sending}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-foreground">E-mail</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={sending}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              required
            />
          </label>
        </div>
        <label className="mt-4 block text-sm">
          <span className="mb-1 block font-medium text-foreground">Správa</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={sending}
            rows={5}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            required
          />
        </label>

        <button
          type="submit"
          disabled={sending}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-glow transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {sending ? "Odosielam..." : "Kontaktuj nás"}
        </button>
      </form>
    </div>
  );
}
