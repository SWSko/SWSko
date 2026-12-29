import type { CountryCode } from "@/lib/countries";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import PushStatus from "@/components/PushStatus";
import ReporterStats from "@/components/profile/ReporterStats";
import { DeleteAccount, LoginSettings } from "@/components/profile/AccountSettings";
import AppearanceSettings from "@/components/profile/AppearanceSettings";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { userError } from "@/lib/user-errors";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getProfile, updateProfile } from "@/lib/profiles.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2Icon, SaveIcon, LogOutIcon, SendIcon } from "lucide-react";
import { ImageUpload } from "@/components/ImageUpload";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import ObecAutocomplete from "@/components/ObecAutocomplete";
import { rememberPlace } from "@/lib/last-place";
import { XIcon } from "lucide-react";
import type { FavoritePlace } from "@/lib/profiles.functions";
import { sendTestPush } from "@/lib/notifications.functions";
import { getCurrentPushSubscription } from "@/lib/push-subscribe";
import { PushDevices, PUSH_DEVICES_KEY } from "@/components/PushDevices";
import { OKRESY, OKRES_NEIGHBORS } from "@/lib/okres-neighbors";
import { CZ_DISTRICT_CENTERS } from "@/lib/cz-districts";
import { AT_DISTRICT_CENTERS } from "@/lib/at-districts";
import { useLanguage } from "@/i18n";
import { useIsStaff } from "@/hooks/useIsStaff";
import { type TranslationKey } from "@/i18n";
import { PL_DISTRICT_CENTERS } from "@/lib/pl-districts";
import { HU_DISTRICT_CENTERS } from "@/lib/hu-districts";
import { RAIN_ALERTS_AVAILABLE } from "@/lib/rain-alerts-config";

type Country = CountryCode;

const COUNTRY_KEYS: { value: Country; key: TranslationKey }[] = [
  { value: "SK", key: "profile.countrySK" },
  { value: "CZ", key: "profile.countryCZ" },
  { value: "AT", key: "profile.countryAT" },
  { value: "PL", key: "profile.countryPL" },
  { value: "HU", key: "profile.countryHU" },
];

const DISTRICTS: Record<Country, string[]> = {
  SK: [...OKRESY],
  CZ: CZ_DISTRICT_CENTERS.map((d) => d.name),
  AT: AT_DISTRICT_CENTERS.map((d) => d.name),
  PL: PL_DISTRICT_CENTERS.map((d) => d.name),
  HU: HU_DISTRICT_CENTERS.map((d) => d.name),
};

const NOTIF_FIELDS = [
  { key: "notif_flash", labelKey: "profile.notifFlashLabel", hintKey: "profile.notifFlashHint" },
  {
    key: "notif_forecast",
    labelKey: "profile.notifForecastLabel",
    hintKey: "profile.notifForecastHint",
  },
  {
    key: "notif_article",
    labelKey: "profile.notifArticleLabel",
    hintKey: "profile.notifArticleHint",
  },
  { key: "notif_storm", labelKey: "profile.notifStormLabel", hintKey: "profile.notifStormHint" },
  { key: "notif_report", labelKey: "profile.notifReportLabel", hintKey: "profile.notifReportHint" },
  {
    key: "notif_storm_all",
    labelKey: "profile.notifStormAllLabel",
    hintKey: "profile.notifStormAllHint",
  },
  { key: "notif_wind", labelKey: "profile.notifWindLabel", hintKey: "profile.notifWindHint" },
  {
    key: "notif_rain_nowcast",
    labelKey: "profile.notifRainNowcastLabel",
    hintKey: "profile.notifRainNowcastHint",
  },
  { key: "notif_frost", labelKey: "profile.notifFrostLabel", hintKey: "profile.notifFrostHint" },
  { key: "notif_quake", labelKey: "profile.notifQuakeLabel", hintKey: "profile.notifQuakeHint" },
  {
    key: "notif_morning",
    labelKey: "profile.notifMorningLabel",
    hintKey: "profile.notifMorningHint",
  },
] as const;

type ProfileTab = "miesta" | "upozornenia" | "ucet";
const TABS: { id: ProfileTab; label: string }[] = [
  { id: "miesta", label: "Moje miesta" },
  { id: "upozornenia", label: "Upozornenia" },
  { id: "ucet", label: "Účet" },
];

export const Route = createFileRoute("/_authenticated/profil")({
  validateSearch: (search: Record<string, unknown>): { tab?: ProfileTab } => {
    const tab = search["tab"];
    return tab === "miesta" || tab === "upozornenia" || tab === "ucet" ? { tab } : {};
  },
  component: ProfilePage,
  head: () => ({
    meta: [
      { title: "Môj profil | Severe Weather Slovakia" },
      {
        name: "description",
        content: "Správa profilu používateľa komunity Severe Weather Slovakia.",
      },
      { property: "og:title", content: "Môj profil | Severe Weather Slovakia" },
      {
        property: "og:description",
        content: "Správa profilu používateľa komunity Severe Weather Slovakia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ProfilePage() {
  const router = useRouter();
  const { t } = useLanguage();
  const search = Route.useSearch();
  const tab: ProfileTab = search.tab ?? "miesta";
  const setTab = (next: ProfileTab) =>
    void router.navigate({ to: "/profil", search: { tab: next }, replace: true });
  const { isStaff } = useIsStaff();
  const queryClient = useQueryClient();
  const fetchProfile = useServerFn(getProfile);
  const saveProfile = useServerFn(updateProfile);
  const testPush = useServerFn(sendTestPush);
  const [testingPush, setTestingPush] = useState(false);

  async function handleTestPush() {
    if (testingPush) return;
    setTestingPush(true);
    try {
      // Test nič nepripája: pošle sa len na zariadenia, ktoré už k účtu patria.
      const sub = await getCurrentPushSubscription();
      const result = await testPush({ data: sub ? { endpoint: sub.endpoint } : {} });
      if (result.sent > 0) toast.success(t("profile.notifTestSent", { count: result.sent }));
      else if (result.devices > 0)
        toast.error(t("profile.notifTestFailed", { count: result.devices }));
      if (!sub) toast.warning(t("profile.notifTestNoBrowser"));
      else if (result.thisDevice === false) toast.warning(t("profile.notifTestNotLinked"));
      void queryClient.invalidateQueries({ queryKey: PUSH_DEVICES_KEY });
    } catch (err) {
      console.error(err);
      toast.error(t("profile.notifTestError"));
    } finally {
      setTestingPush(false);
    }
  }

  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      // Token môže byť po obnove stránky k dispozícii až o chvíľu.
      const { data } = await supabase.auth.getSession();
      if (!data.session?.access_token) throw new Error("Čakám na prihlásenie…");
      return fetchProfile();
    },
    retry: 3,
    retryDelay: 300,
  });

  const [form, setForm] = useState({
    username: profile?.username ?? "",
    display_name: profile?.display_name ?? "",
    avatar_url: profile?.avatar_url ?? "",
    bio: profile?.bio ?? "",
  });
  const [places, setPlaces] = useState<FavoritePlace[]>([]);
  const [placeInput, setPlaceInput] = useState("");
  const [homeOkres, setHomeOkres] = useState("");
  /** obec vybraná zo zoznamu; text v poli je zvlášť */
  const [homeObec, setHomeObec] = useState("");
  const [obecInput, setObecInput] = useState("");
  const chooseObec = (name: string) => {
    setHomeObec(name);
    setObecInput(name);
  };
  const [homeCountry, setHomeCountry] = useState<Country>("SK");
  const [notifCountries, setNotifCountries] = useState<Country[]>(["SK"]);
  const [placeCountry, setPlaceCountry] = useState<Country>("SK");
  const [notif, setNotif] = useState({
    notif_flash: true,
    notif_forecast: true,
    notif_article: true,
    notif_storm: true,
    notif_report: true,
    notif_storm_all: false,
    notif_wind: true,
    notif_rain_nowcast: true,
    notif_frost: false,
    notif_quake: false,
    notif_morning: false,
  });
  const [quiet, setQuiet] = useState({
    quiet_hours_enabled: false,
    quiet_from: 22,
    quiet_to: 7,
    quiet_allow_severe: true,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Načítané údaje z databázy premietni do formulára (aj pri opätovnom prihlásení).
  useEffect(() => {
    if (!profile) return;
    setForm({
      username: profile.username ?? "",
      display_name: profile.display_name ?? "",
      avatar_url: profile.avatar_url ?? "",
      bio: profile.bio ?? "",
    });
    setPlaces(profile.favorite_places ?? []);
    setHomeOkres(profile.home_okres ?? "");
    setHomeObec(profile.home_obec ?? "");
    setObecInput(profile.home_obec ?? "");
    setHomeCountry((profile.home_country ?? "SK") as Country);
    setNotifCountries(
      (profile.notif_countries?.length ? profile.notif_countries : ["SK"]) as Country[],
    );
    setNotif({
      notif_flash: profile.notif_flash,
      notif_forecast: profile.notif_forecast,
      notif_article: profile.notif_article,
      notif_storm: profile.notif_storm,
      notif_report: profile.notif_report,
      notif_storm_all: profile.notif_storm_all,
      notif_wind: profile.notif_wind,
      notif_rain_nowcast: profile.notif_rain_nowcast,
      notif_frost: profile.notif_frost,
      notif_quake: profile.notif_quake,
      notif_morning: profile.notif_morning,
    });
    setQuiet({
      quiet_hours_enabled: profile.quiet_hours_enabled,
      quiet_from: profile.quiet_from,
      quiet_to: profile.quiet_to,
      quiet_allow_severe: profile.quiet_allow_severe,
    });
  }, [profile]);

  async function handleSubmit(e: { preventDefault: () => void }) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await saveProfile({
        data: {
          ...form,
          favorite_places: places,
          home_okres: homeOkres || null,
          home_obec: (homeCountry === "SK" && homeOkres && homeObec) || null,
          home_country: homeCountry,
          ...(isStaff ? { notif_countries: notifCountries } : {}),
          ...notif,
          ...quiet,
        },
      });
      // nové miesto má hneď platiť aj na úvode v tomto prehliadači
      const placeChanged =
        homeOkres !== (profile?.home_okres ?? "") || homeObec !== (profile?.home_obec ?? "");
      if (placeChanged && homeCountry === "SK" && homeOkres)
        rememberPlace(homeOkres, homeObec && homeObec !== homeOkres ? homeObec : null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["profile"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-home-okres"] }),
      ]);
      setSaved(true);
      toast.success(t("profile.saveSuccess"));
    } catch (err) {
      console.error(err);
      toast.error(userError(err, t("profile.saveError")));
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await router.navigate({ to: "/auth", replace: true });
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2Icon className="h-8 w-8 animate-spin text-accent" />
      </main>
    );
  }

  if (isError || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-xl text-foreground">{t("profile.loadErrorTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p role="alert" className="text-sm text-muted-foreground">
              {t("profile.loadErrorHint")}
            </p>
            {error && (
              <p className="text-xs text-destructive">
                {userError(error, "Údaje sa nepodarilo načítať.")}
              </p>
            )}
            <Button type="button" onClick={() => void refetch()}>
              {t("profile.retry")}
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-4 text-3xl font-bold text-foreground">{t("profile.title")}</h1>
        <ReporterStats />
        <div
          role="tablist"
          aria-label="Časti profilu"
          className="mb-6 grid grid-cols-3 gap-1 rounded-lg border border-border bg-card/50 p-1"
        >
          {TABS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={tab === x.id}
              onClick={() => setTab(x.id)}
              className={`rounded-md px-3 py-2 text-sm font-semibold transition ${tab === x.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
        <div className="space-y-6">
          {/* Všetky záložky ostávajú v jednom formulári – uloženie platí pre celý profil. */}
          <div hidden={tab !== "miesta"} className="space-y-6">
            <Card className="border-border bg-surface">
              <CardHeader>
                <CardTitle className="text-xl text-foreground">
                  {t("profile.homeDistrictTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{t("profile.homeDistrictHint")}</p>
                <div className="space-y-2">
                  <Label htmlFor="home_country">{t("profile.country")}</Label>
                  <select
                    id="home_country"
                    value={homeCountry}
                    onChange={(e) => {
                      setHomeCountry(e.target.value as Country);
                      setHomeOkres("");
                      chooseObec("");
                    }}
                    className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  >
                    {COUNTRY_KEYS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {t(c.key)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="home_okres">{t("profile.homeDistrict")}</Label>
                  <select
                    id="home_okres"
                    value={homeOkres}
                    onChange={(e) => {
                      setHomeOkres(e.target.value);
                      chooseObec("");
                    }}
                    className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  >
                    <option value="">{t("profile.homeDistrictNone")}</option>
                    {DISTRICTS[homeCountry].map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                {homeCountry === "SK" && (
                  <div className="space-y-2">
                    <Label htmlFor="home_obec">{t("profile.homeObec")}</Label>
                    <ObecAutocomplete
                      id="home_obec"
                      value={obecInput}
                      placeholder={t("profile.homeObecPlaceholder")}
                      onChange={(v) => {
                        setObecInput(v);
                        setHomeObec("");
                      }}
                      onSelect={(o) => {
                        chooseObec(o.n);
                        setHomeOkres(o.o);
                      }}
                    />
                    <p className="text-xs text-muted-foreground">
                      {obecInput.trim() && !homeObec
                        ? t("profile.homeObecPick")
                        : t("profile.homeObecHint")}
                    </p>
                  </div>
                )}
                {homeOkres && homeCountry === "SK" && (
                  <div className="rounded-md border border-border bg-background/50 p-3 text-xs text-muted-foreground">
                    <strong className="text-foreground">{t("profile.neighborDistricts")}</strong>{" "}
                    {(OKRES_NEIGHBORS[homeOkres] ?? []).join(", ")}
                    <p className="mt-1">{t("profile.neighborHint", { okres: homeOkres })}</p>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card className="border-border bg-surface">
              <CardHeader>
                <CardTitle className="text-xl text-foreground">
                  {t("profile.favoritePlacesTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{t("profile.favoritePlacesHint")}</p>
                <div className="flex flex-wrap gap-2">
                  {places.map((p) => (
                    <span
                      key={`${p.country}-${p.name}-${p.okres}`}
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-sm text-foreground"
                    >
                      {p.name}
                      <span className="text-xs text-muted-foreground">
                        {p.okres} · {p.country}
                      </span>
                      <button
                        type="button"
                        aria-label={t("profile.removePlace", { name: p.name })}
                        onClick={() =>
                          setPlaces((prev) =>
                            prev.filter(
                              (x) =>
                                x.name !== p.name || x.okres !== p.okres || x.country !== p.country,
                            ),
                          )
                        }
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <XIcon className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                  {places.length === 0 && (
                    <span className="text-sm text-muted-foreground">{t("profile.noPlaces")}</span>
                  )}
                </div>
                {places.length < 3 && (
                  <div className="space-y-2">
                    <Label htmlFor="favorite-country">{t("profile.favoriteCountry")}</Label>
                    <select
                      id="favorite-country"
                      value={placeCountry}
                      onChange={(e) => {
                        setPlaceCountry(e.target.value as Country);
                        setPlaceInput("");
                      }}
                      className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                    >
                      {COUNTRY_KEYS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {t(c.key)}
                        </option>
                      ))}
                    </select>
                    <ObecAutocomplete
                      id="favorite-place"
                      country={placeCountry}
                      value={placeInput}
                      onChange={setPlaceInput}
                      placeholder={t("profile.placePlaceholder")}
                      onSelect={(obec) => {
                        setPlaces((prev) =>
                          prev.some(
                            (x) =>
                              x.name === obec.n && x.okres === obec.o && x.country === placeCountry,
                          ) || prev.length >= 3
                            ? prev
                            : [...prev, { name: obec.n, okres: obec.o, country: placeCountry }],
                        );
                        setPlaceInput("");
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          <div hidden={tab !== "upozornenia"} className="space-y-6">
            <Card className="border-border bg-surface">
              <CardHeader>
                <CardTitle className="text-xl text-foreground">{t("profile.pushTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <PushStatus />
                <p className="text-sm text-muted-foreground">{t("profile.pushHint")}</p>
                {isStaff && (
                  <div className="space-y-2 rounded-md border border-border bg-background/50 p-3">
                    <Label>{t("profile.notifCountriesTitle")}</Label>
                    <p className="text-xs text-muted-foreground">
                      {t("profile.notifCountriesHint")}
                    </p>
                    <div className="flex flex-wrap gap-4 pt-1">
                      {COUNTRY_KEYS.map((c) => (
                        <label
                          key={c.value}
                          className="flex items-center gap-2 text-sm text-foreground"
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-accent"
                            checked={notifCountries.includes(c.value)}
                            onChange={(e) =>
                              setNotifCountries((prev) => {
                                const next = e.target.checked
                                  ? [...new Set([...prev, c.value])]
                                  : prev.filter((x) => x !== c.value);
                                return next.length ? next : prev;
                              })
                            }
                          />
                          {t(c.key)}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {NOTIF_FIELDS.map((f) => (
                  <div key={f.key} className="flex items-center justify-between gap-4">
                    <div>
                      <Label htmlFor={f.key}>{t(f.labelKey)}</Label>
                      <p className="text-xs text-muted-foreground">
                        {f.key === "notif_rain_nowcast" && !RAIN_ALERTS_AVAILABLE
                          ? t("profile.notifTemporarilyUnavailable")
                          : t(f.hintKey)}
                      </p>
                    </div>
                    <Switch
                      id={f.key}
                      checked={notif[f.key]}
                      disabled={f.key === "notif_rain_nowcast" && !RAIN_ALERTS_AVAILABLE}
                      onCheckedChange={(v) => setNotif((n) => ({ ...n, [f.key]: v }))}
                    />
                  </div>
                ))}
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleTestPush()}
                    disabled={testingPush}
                  >
                    {testingPush ? (
                      <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <SendIcon className="mr-2 h-4 w-4" />
                    )}
                    {testingPush ? t("profile.notifTestSending") : t("profile.notifTestButton")}
                  </Button>
                </div>
                <PushDevices />
              </CardContent>
            </Card>
            <Card className="border-border bg-surface">
              <CardHeader>
                <CardTitle className="text-xl text-foreground">
                  {t("profile.quietHoursTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{t("profile.quietHoursHint")}</p>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <Label htmlFor="quiet_hours_enabled">{t("profile.quietHoursEnable")}</Label>
                    <p className="text-xs text-muted-foreground">
                      {t("profile.quietHoursEnableHint")}
                    </p>
                  </div>
                  <Switch
                    id="quiet_hours_enabled"
                    checked={quiet.quiet_hours_enabled}
                    onCheckedChange={(v) => setQuiet((q) => ({ ...q, quiet_hours_enabled: v }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="quiet_from">{t("profile.quietFrom")}</Label>
                    <select
                      id="quiet_from"
                      value={quiet.quiet_from}
                      disabled={!quiet.quiet_hours_enabled}
                      onChange={(e) =>
                        setQuiet((q) => ({ ...q, quiet_from: Number(e.target.value) }))
                      }
                      className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50"
                    >
                      {Array.from({ length: 24 }).map((_, h) => (
                        <option key={h} value={h}>{`${String(h).padStart(2, "0")}:00`}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="quiet_to">{t("profile.quietTo")}</Label>
                    <select
                      id="quiet_to"
                      value={quiet.quiet_to}
                      disabled={!quiet.quiet_hours_enabled}
                      onChange={(e) =>
                        setQuiet((q) => ({ ...q, quiet_to: Number(e.target.value) }))
                      }
                      className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50"
                    >
                      {Array.from({ length: 24 }).map((_, h) => (
                        <option key={h} value={h}>{`${String(h).padStart(2, "0")}:00`}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <Label htmlFor="quiet_allow_severe">{t("profile.quietAllowSevere")}</Label>
                    <p className="text-xs text-muted-foreground">
                      {t("profile.quietAllowSevereHint")}
                    </p>
                  </div>
                  <Switch
                    id="quiet_allow_severe"
                    checked={quiet.quiet_allow_severe}
                    disabled={!quiet.quiet_hours_enabled}
                    onCheckedChange={(v) => setQuiet((q) => ({ ...q, quiet_allow_severe: v }))}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
          <div hidden={tab !== "ucet"} className="space-y-6">
            <Card className="border-border bg-surface">
              <CardHeader>
                <CardTitle className="text-xl text-foreground">{t("profile.dataTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="username">{t("profile.username")}</Label>
                    <Input
                      id="username"
                      value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })}
                      placeholder={t("profile.usernamePlaceholder")}
                      className="bg-background"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="display_name">{t("profile.displayName")}</Label>
                    <Input
                      id="display_name"
                      value={form.display_name}
                      onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                      placeholder={t("profile.displayNamePlaceholder")}
                      className="bg-background"
                    />
                  </div>
                  <ImageUpload
                    id="avatar"
                    label={t("profile.avatar")}
                    bucket="avatars"
                    folder={profile?.id}
                    value={form.avatar_url}
                    onChange={(url) => setForm((f) => ({ ...f, avatar_url: url }))}
                  />
                  <div className="space-y-2">
                    <Label htmlFor="bio">{t("profile.bio")}</Label>
                    <Textarea
                      id="bio"
                      value={form.bio}
                      onChange={(e) => setForm({ ...form, bio: e.target.value })}
                      placeholder={t("profile.bioPlaceholder")}
                      className="bg-background"
                      rows={4}
                    />
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
          <div className="sticky bottom-20 z-30 mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background/95 p-3 shadow-lg backdrop-blur sm:bottom-4">
            <Button type="button" onClick={handleSubmit} disabled={saving}>
              {saving ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <SaveIcon className="mr-2 h-4 w-4" />
              )}
              {t("profile.save")}
            </Button>
            {saved && <span className="text-sm text-accent">{t("profile.savedNotice")}</span>}
          </div>
        </div>

        {tab === "ucet" ? (
          <div className="mt-6 space-y-6">
            <AppearanceSettings />
            <LoginSettings />
            <Button variant="outline" onClick={handleSignOut} className="w-full sm:w-auto">
              <LogOutIcon className="mr-2 h-4 w-4" />
              {t("profile.signOut")}
            </Button>
            <DeleteAccount isStaff={isStaff} />
          </div>
        ) : null}
      </div>
    </main>
  );
}
