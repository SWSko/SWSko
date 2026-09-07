import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2Icon, MapPinIcon, BellIcon, CheckIcon } from "lucide-react";
import { getProfile, updateProfile } from "@/lib/profiles.functions";
import { OKRESY } from "@/lib/okres-neighbors";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const NOTIFS = [
  { key: "notif_storm", label: "Búrky v mojom okrese" },
  { key: "notif_wind", label: "Silný vietor v mojom okrese" },
  { key: "notif_report", label: "Hlásenia z okolia" },
  { key: "notif_flash", label: "Flash news" },
  { key: "notif_forecast", label: "Nové predpovede" },
  { key: "notif_article", label: "Nové aktuality" },
] as const;

export const Route = createFileRoute("/_authenticated/vitaj")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, follow" },
      { title: "Vitaj v Severe Weather Slovakia" },
      {
        name: "description",
        content: "Nastav si okres a upozornenia, aby si dostával presne to, čo ťa zaujíma.",
      },
      { property: "og:title", content: "Vitaj v Severe Weather Slovakia" },
      {
        property: "og:description",
        content: "Krátke nastavenie okresu a upozornení po registrácii.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WelcomePage,
});

function WelcomePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const fetchProfile = useServerFn(getProfile);
  const saveProfile = useServerFn(updateProfile);

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchProfile(),
    staleTime: 60_000,
  });

  const [step, setStep] = useState(1);
  const [okres, setOkres] = useState<string>("");
  const [notifs, setNotifs] = useState<Record<string, boolean>>({
    notif_storm: true,
    notif_wind: true,
    notif_report: true,
    notif_flash: true,
    notif_forecast: true,
    notif_article: false,
  });
  const [saving, setSaving] = useState(false);

  const currentOkres = okres || profile?.home_okres || "";

  async function finish() {
    setSaving(true);
    try {
      await saveProfile({
        data: {
          ...(currentOkres ? { home_okres: currentOkres } : {}),
          ...notifs,
        },
      });
      await qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Hotovo, máš nastavené.");
      await router.navigate({ to: "/", replace: true });
    } catch {
      toast.error("Nastavenie sa nepodarilo uložiť. Skús to znova.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold">Vitaj v Severe Weather Slovakia</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Dve rýchle otázky a budeš dostávať presne to počasie, ktoré ťa zaujíma.
      </p>

      <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        <span className={step >= 1 ? "font-semibold text-primary" : ""}>1. Okres</span>
        <span>—</span>
        <span className={step >= 2 ? "font-semibold text-primary" : ""}>2. Upozornenia</span>
      </div>

      {step === 1 ? (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPinIcon className="h-4 w-4 text-primary" /> Kde bývaš?
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Podľa okresu ti ukážeme „Moje počasie“ na úvodnej stránke a pošleme upozornenia len
              na to, čo sa deje u teba a v susedstve.
            </p>
            <select
              aria-label="Okres bydliska"
              value={currentOkres}
              onChange={(e) => setOkres(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">Vyber okres…</option>
              {OKRESY.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <div className="mt-4 flex gap-2">
              <Button onClick={() => setStep(2)} disabled={!currentOkres}>
                Pokračovať
              </Button>
              <Button variant="ghost" onClick={() => setStep(2)}>
                Preskočiť
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellIcon className="h-4 w-4 text-primary" /> Čo ti máme posielať?
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {NOTIFS.map((n) => (
                <li key={n.key} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-sm">{n.label}</span>
                  <Switch
                    checked={!!notifs[n.key]}
                    onCheckedChange={(v) => setNotifs((s) => ({ ...s, [n.key]: v }))}
                    aria-label={n.label}
                  />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              Všetko sa dá kedykoľvek zmeniť v profile, vrátane tichých hodín.
            </p>
            <div className="mt-4 flex gap-2">
              <Button onClick={finish} disabled={saving}>
                {saving ? (
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CheckIcon className="mr-2 h-4 w-4" />
                )}
                Dokončiť
              </Button>
              <Button variant="ghost" onClick={() => setStep(1)} disabled={saving}>
                Späť
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
