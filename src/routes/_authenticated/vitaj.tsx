import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2Icon, MapPinIcon, BellIcon, CheckIcon } from "lucide-react";
import { getProfile, updateProfile } from "@/lib/profiles.functions";
import { enablePushNotifications, pushSupported } from "@/lib/push-subscribe";
import { OKRESY } from "@/lib/okres-neighbors";
import { markWelcomeDone } from "@/lib/after-login";
import { userError } from "@/lib/user-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useT } from "@/i18n";

const NOTIFS = [
  { key: "notif_storm", labelKey: "profile.onNotifStorm" },
  { key: "notif_wind", labelKey: "profile.onNotifWind" },
  { key: "notif_report", labelKey: "profile.onNotifReport" },
  { key: "notif_flash", labelKey: "profile.onNotifFlash" },
  { key: "notif_forecast", labelKey: "profile.onNotifForecast" },
  { key: "notif_article", labelKey: "profile.onNotifArticle" },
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
  const t = useT();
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
  /** null = človek pole nezmenil, platí meno z profilu */
  const [name, setName] = useState<string | null>(null);
  const currentName = name ?? profile?.display_name ?? "";

  const currentOkres = okres || profile?.home_okres || "";

  async function finish() {
    setSaving(true);
    try {
      await saveProfile({
        data: {
          ...(currentOkres ? { home_okres: currentOkres } : {}),
          ...(name === null ? {} : { display_name: name.trim() }),
          ...notifs,
        },
      });
      markWelcomeDone();
      await qc.invalidateQueries({ queryKey: ["profile"] });
      // Bez odberu v prehliadači by nastavenia nič nedoručili – povolenie si vypýtame hneď tu.
      if (Object.values(notifs).some(Boolean) && pushSupported()) {
        const push = await enablePushNotifications();
        if (push === "denied") toast.info(t("profile.onboardingPushDenied"));
        else if (push === "error") toast.error(t("profile.onboardingPushError"));
      }
      toast.success(t("profile.onboardingSuccess"));
      await router.navigate({ to: "/", replace: true });
    } catch (err) {
      toast.error(userError(err, t("profile.onboardingError")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold">{t("profile.onboardingTitle")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("profile.onboardingSubtitle")}</p>

      <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        <span className={step >= 1 ? "font-semibold text-primary" : ""}>
          {t("profile.onboardingStep1")}
        </span>
        <span>—</span>
        <span className={step >= 2 ? "font-semibold text-primary" : ""}>
          {t("profile.onboardingStep2")}
        </span>
      </div>

      {step === 1 ? (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPinIcon className="h-4 w-4 text-primary" /> {t("profile.onboardingWhereTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">{t("profile.onboardingWhereHint")}</p>
            <select
              aria-label={t("profile.onboardingDistrictAria")}
              value={currentOkres}
              onChange={(e) => setOkres(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">{t("profile.onboardingDistrictPlaceholder")}</option>
              {OKRESY.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <label htmlFor="welcome-name" className="mt-4 block text-sm font-medium">
              {t("profile.onboardingName")}
            </label>
            <Input
              id="welcome-name"
              value={currentName}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              autoComplete="nickname"
              placeholder={t("profile.onboardingNamePlaceholder")}
              className="mt-1 bg-background"
            />
            <p className="mt-1 text-xs text-muted-foreground">{t("profile.onboardingNameHint")}</p>
            <div className="mt-4 flex gap-2">
              <Button onClick={() => setStep(2)} disabled={!currentOkres}>
                {t("profile.continue")}
              </Button>
              <Button variant="ghost" onClick={() => setStep(2)}>
                {t("profile.skip")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellIcon className="h-4 w-4 text-primary" /> {t("profile.onboardingNotifTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {NOTIFS.map((n) => (
                <li key={n.key} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-sm">{t(n.labelKey)}</span>
                  <Switch
                    checked={!!notifs[n.key]}
                    onCheckedChange={(v) => setNotifs((s) => ({ ...s, [n.key]: v }))}
                    aria-label={t(n.labelKey)}
                  />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">{t("profile.onboardingNotifHint")}</p>
            <div className="mt-4 flex gap-2">
              <Button onClick={finish} disabled={saving}>
                {saving ? (
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CheckIcon className="mr-2 h-4 w-4" />
                )}
                {t("profile.finish")}
              </Button>
              <Button variant="ghost" onClick={() => setStep(1)} disabled={saving}>
                {t("profile.back")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
