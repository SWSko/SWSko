import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getProfile, updateProfile } from "@/lib/profiles.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2Icon, SaveIcon, LogOutIcon } from "lucide-react";
import { ImageUpload } from "@/components/ImageUpload";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import ObecAutocomplete from "@/components/ObecAutocomplete";
import { XIcon } from "lucide-react";
import type { FavoritePlace } from "@/lib/profiles.functions";
import { linkPushSubscription } from "@/lib/notifications.functions";
import { OKRESY, OKRES_NEIGHBORS } from "@/lib/okres-neighbors";
import { CZ_DISTRICT_CENTERS } from "@/lib/cz-districts";
import { AT_DISTRICT_CENTERS } from "@/lib/at-districts";

type Country = "SK" | "CZ" | "AT";

const COUNTRIES: { value: Country; label: string }[] = [
  { value: "SK", label: "Slovensko" },
  { value: "CZ", label: "Česko" },
  { value: "AT", label: "Rakúsko" },
];

const DISTRICTS: Record<Country, string[]> = {
  SK: [...OKRESY],
  CZ: CZ_DISTRICT_CENTERS.map((d) => d.name),
  AT: AT_DISTRICT_CENTERS.map((d) => d.name),
};

const NOTIF_FIELDS = [
  {
    key: "notif_flash",
    label: "Flash news",
    hint: "Krátke aktuálne správy (manuálne alebo automatické). Prídu okamžite, ako vzniknú.",
  },
  {
    key: "notif_forecast",
    label: "Predpovede",
    hint: "Keď admini pridajú novú textovú predpoveď počasia s obrázkom.",
  },
  {
    key: "notif_article",
    label: "Aktuality",
    hint: "Keď vyjde nový článok na webe.",
  },
  {
    key: "notif_storm",
    label: "Upozornenia na búrky",
    hint: "Automaticky, keď systém zaznamená búrku v tvojom okrese alebo susedných okresoch (podľa „Môj okres“).",
  },
  {
    key: "notif_report",
    label: "Hlásenia z okolia",
    hint: "Keď niekto nahlási búrku, dážď či iný jav z tvojho okresu alebo susedných okresov.",
  },
  {
    key: "notif_storm_all",
    label: "Búrky z celého Slovenska",
    hint: "Automatická detekcia búrok bez ohľadu na okres. Pre užívateľov, ktorí chcú vedieť o všetkých búrkach na Slovensku.",
  },
  {
    key: "notif_wind",
    label: "Silný vietor",
    hint: "Keď SHMÚ zaznamená náraz vetra nad 72 km/h v tvojom okrese alebo susedných okresoch.",
  },
] as const;

export const Route = createFileRoute("/_authenticated/profil")({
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
  const queryClient = useQueryClient();
  const fetchProfile = useServerFn(getProfile);
  const saveProfile = useServerFn(updateProfile);
  const linkPush = useServerFn(linkPushSubscription);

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
  const [homeCountry, setHomeCountry] = useState<Country>("SK");
  const [placeCountry, setPlaceCountry] = useState<Country>("SK");
  const [notif, setNotif] = useState({
    notif_flash: true,
    notif_forecast: true,
    notif_article: true,
    notif_storm: true,
    notif_report: true,
    notif_storm_all: false,
    notif_wind: true,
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
    setHomeCountry((profile.home_country ?? "SK") as Country);
    setNotif({
      notif_flash: profile.notif_flash,
      notif_forecast: profile.notif_forecast,
      notif_article: profile.notif_article,
      notif_storm: profile.notif_storm,
      notif_report: profile.notif_report,
      notif_storm_all: profile.notif_storm_all,
      notif_wind: profile.notif_wind,
    });
    setQuiet({
      quiet_hours_enabled: profile.quiet_hours_enabled,
      quiet_from: profile.quiet_from,
      quiet_to: profile.quiet_to,
      quiet_allow_severe: profile.quiet_allow_severe,
    });
  }, [profile]);

  // Prepojí existujúci odber push správ s účtom, aby platili nastavenia nižšie.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) void linkPush({ data: { endpoint: sub.endpoint } }).catch(() => {});
      })
      .catch(() => {});
  }, [linkPush]);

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
          home_country: homeCountry,
          ...notif,
          ...quiet,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      setSaved(true);
      toast.success("Profil bol uložený.");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Profil sa nepodarilo uložiť.");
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
            <CardTitle className="text-xl text-foreground">Profil sa nepodarilo načítať</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p role="alert" className="text-sm text-muted-foreground">
              Tvoje uložené údaje zostali zachované. Skús ich načítať znova.
            </p>
            {error instanceof Error && <p className="text-xs text-destructive">{error.message}</p>}
            <Button type="button" onClick={() => void refetch()}>
              Načítať profil znova
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-6 text-3xl font-bold text-foreground">Môj profil</h1>

        <Card className="border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-xl text-foreground">Údaje profilu</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Používateľské meno</Label>
                <Input
                  id="username"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="tvoj_username"
                  className="bg-background"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="display_name">Zobrazované meno</Label>
                <Input
                  id="display_name"
                  value={form.display_name}
                  onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                  placeholder="Tvoje meno"
                  className="bg-background"
                />
              </div>
              <ImageUpload
                id="avatar"
                label="Avatar"
                bucket="avatars"
                folder={profile?.id}
                value={form.avatar_url}
                onChange={(url) => setForm((f) => ({ ...f, avatar_url: url }))}
              />
              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea
                  id="bio"
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="Pár slov o tebe..."
                  className="bg-background"
                  rows={4}
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <SaveIcon className="mr-2 h-4 w-4" />
                  )}
                  Uložiť zmeny
                </Button>
                {saved && <span className="text-sm text-accent">Zmeny boli uložené.</span>}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="mt-6 border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-xl text-foreground">Môj okres</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Tvoje hlavné bydlisko. Podľa neho ti budú chodiť upozornenia na búrky, silný vietor a
              hlásenia <strong>z tvojho okresu aj zo susedných okresov</strong>. Toto nastavenie má
              prednosť pred obľúbenými mestami.
            </p>
            <div className="space-y-2">
              <Label htmlFor="home_country">Krajina</Label>
              <select
                id="home_country"
                value={homeCountry}
                onChange={(e) => {
                  setHomeCountry(e.target.value as Country);
                  setHomeOkres("");
                }}
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="home_okres">Okres bydliska</Label>
              <select
                id="home_okres"
                value={homeOkres}
                onChange={(e) => setHomeOkres(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
              >
                <option value="">— nevybraté (použijú sa obľúbené mestá) —</option>
                {DISTRICTS[homeCountry].map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            {homeOkres && homeCountry === "SK" && (
              <div className="rounded-md border border-border bg-background/50 p-3 text-xs text-muted-foreground">
                <strong className="text-foreground">Susedné okresy:</strong>{" "}
                {(OKRES_NEIGHBORS[homeOkres] ?? []).join(", ")}
                <p className="mt-1">
                  Upozornenia prídu z okresu {homeOkres} aj z vymenovaných susedných okresov.
                </p>
              </div>
            )}
            <Button onClick={handleSubmit} disabled={saving} size="sm">
              {saving ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <SaveIcon className="mr-2 h-4 w-4" />
              )}
              Uložiť
            </Button>
          </CardContent>
        </Card>

        <Card className="mt-6 border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-xl text-foreground">Obľúbené mestá</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Miesta, ktoré chceš mať rýchlo poruke na úvodnej obrazovke (teploty, počasie). Ak{" "}
              <strong>okres bydliska nemáš vybratý</strong>, slúžia aj ako náhrada — upozornenia na
              búrky a hlásenia ti prídu z okresov týchto miest. Ak máš okres bydliska vybratý,
              obľúbené mestá ovplyvnia len dashboard.
            </p>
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
                    aria-label={`Odstrániť ${p.name}`}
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
                <span className="text-sm text-muted-foreground">Zatiaľ žiadne mesto.</span>
              )}
            </div>
            {places.length < 3 && (
              <div className="space-y-2">
                <Label htmlFor="favorite-country">Krajina</Label>
                <select
                  id="favorite-country"
                  value={placeCountry}
                  onChange={(e) => {
                    setPlaceCountry(e.target.value as Country);
                    setPlaceInput("");
                  }}
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <ObecAutocomplete
                  id="favorite-place"
                  country={placeCountry}
                  value={placeInput}
                  onChange={setPlaceInput}
                  placeholder="Zadaj mesto alebo obec…"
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
            <Button onClick={handleSubmit} disabled={saving} size="sm">
              {saving ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <SaveIcon className="mr-2 h-4 w-4" />
              )}
              Uložiť
            </Button>
          </CardContent>
        </Card>

        <Card className="mt-6 border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-xl text-foreground">Push upozornenia do telefónu</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Vyber si, ktoré udalosti ti majú prísť priamo ako push notifikáciu do telefónu/na
              plochu. Do zvončeka na stránke sa pridávajú všetky upozornenia automaticky, tu si
              nastavíš, čo ti bude vibrovať v mobile.
            </p>
            {NOTIF_FIELDS.map((f) => (
              <div key={f.key} className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor={f.key}>{f.label}</Label>
                  <p className="text-xs text-muted-foreground">{f.hint}</p>
                </div>
                <Switch
                  id={f.key}
                  checked={notif[f.key]}
                  onCheckedChange={(v) => setNotif((n) => ({ ...n, [f.key]: v }))}
                />
              </div>
            ))}
            <Button onClick={handleSubmit} disabled={saving} size="sm">
              {saving ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <SaveIcon className="mr-2 h-4 w-4" />
              )}
              Uložiť
            </Button>
          </CardContent>
        </Card>

        <Card className="mt-6 border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-xl text-foreground">Tiché hodiny</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              V zvolenom čase ti push upozornenia neprídu do telefónu. Do zvončeka na stránke sa
              pridávajú aj naďalej.
            </p>
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="quiet_hours_enabled">Zapnúť tiché hodiny</Label>
                <p className="text-xs text-muted-foreground">Napríklad cez noc.</p>
              </div>
              <Switch
                id="quiet_hours_enabled"
                checked={quiet.quiet_hours_enabled}
                onCheckedChange={(v) => setQuiet((q) => ({ ...q, quiet_hours_enabled: v }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="quiet_from">Od</Label>
                <select
                  id="quiet_from"
                  value={quiet.quiet_from}
                  disabled={!quiet.quiet_hours_enabled}
                  onChange={(e) => setQuiet((q) => ({ ...q, quiet_from: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50"
                >
                  {Array.from({ length: 24 }).map((_, h) => (
                    <option key={h} value={h}>{`${String(h).padStart(2, "0")}:00`}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="quiet_to">Do</Label>
                <select
                  id="quiet_to"
                  value={quiet.quiet_to}
                  disabled={!quiet.quiet_hours_enabled}
                  onChange={(e) => setQuiet((q) => ({ ...q, quiet_to: Number(e.target.value) }))}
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
                <Label htmlFor="quiet_allow_severe">Najzávažnejšie aj v tichu</Label>
                <p className="text-xs text-muted-foreground">
                  Napríklad nárazy vetra nad 90 km/h prejdú aj počas tichých hodín.
                </p>
              </div>
              <Switch
                id="quiet_allow_severe"
                checked={quiet.quiet_allow_severe}
                disabled={!quiet.quiet_hours_enabled}
                onCheckedChange={(v) => setQuiet((q) => ({ ...q, quiet_allow_severe: v }))}
              />
            </div>
            <Button onClick={handleSubmit} disabled={saving} size="sm">
              {saving ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <SaveIcon className="mr-2 h-4 w-4" />
              )}
              Uložiť
            </Button>
          </CardContent>
        </Card>

        <div className="mt-6">
          <Button variant="outline" onClick={handleSignOut} className="w-full sm:w-auto">
            <LogOutIcon className="mr-2 h-4 w-4" />
            Odhlásiť sa
          </Button>
        </div>
      </div>
    </main>
  );
}
