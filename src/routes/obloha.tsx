import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Sunrise, Moon, Stars, Eclipse, Orbit } from "lucide-react";
import { MoonGlyph } from "@/components/MoonGlyph";
import { SkyPlacePicker } from "@/components/SkyPlacePicker";
import { useSkyPlace } from "@/hooks/useSkyPlace";
import {
  formatDateTime,
  formatDayLength,
  formatTime,
  getConjunctions,
  getEclipses,
  getMoonQuarters,
  getNextLocalSolarEclipse,
  getPlanets,
  getSunMoon,
  getUpcomingShowers,
} from "@/lib/astro";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";

const TITLE = "Astronomické udalosti nad Slovenskom — astronómia, Mesiac, meteory";
const DESC =
  "Východ a západ Slnka a Mesiaca, fázy Mesiaca, meteorické roje, zatmenia a viditeľnosť planét zo Slovenska.";

export const Route = createFileRoute("/obloha")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/obloha" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/obloha" }],
  }),
  component: SkyPage,
});

function Card({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card/60 p-4 backdrop-blur sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold tracking-tight">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/40 py-2 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

function SkyPage() {
  usePageView("page", "obloha");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const { place, setPlace, source, locate, locating, error } = useSkyPlace();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 5 * 60_000);
    return () => clearInterval(t);
  }, []);

  const data = useMemo(() => {
    if (!now) return null;
    return {
      sunMoon: getSunMoon(place, now),
      quarters: getMoonQuarters(now, 4),
      showers: getUpcomingShowers(now, 6),
      eclipses: getEclipses(place, now, 3),
      localEclipse: getNextLocalSolarEclipse(now, 14),
      planets: getPlanets(place, now),
      conjunctions: getConjunctions(now, 45),
    };
  }, [place, now]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Astronomické udalosti nad Slovenskom
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Výpočty pre zvolené miesto — Slnko, Mesiac, meteorické roje, zatmenia a planéty.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SkyPlacePicker
            value={place}
            onChange={setPlace}
            source={source}
            onLocate={locate}
            locating={locating}
            error={error}
          />
          <ShareButtons
            url={shareUrl}
            title="Astronomické udalosti nad Slovenskom — SWS"
            variant="compact"
          />
        </div>
      </header>

      {!data ? (
        <div className="h-64 animate-pulse rounded-2xl bg-muted/30" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Slnko a Mesiac" icon={<Sunrise className="h-5 w-5 text-primary" />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Row label="Východ Slnka" value={formatTime(data.sunMoon.sunrise)} />
                <Row label="Západ Slnka" value={formatTime(data.sunMoon.sunset)} />
                <Row label="Dĺžka dňa" value={formatDayLength(data.sunMoon.dayLengthMinutes)} />
                <Row label="Občiansky súmrak" value={formatTime(data.sunMoon.duskCivil)} />
                <Row label="Astronomický súmrak" value={formatTime(data.sunMoon.duskAstro)} />
                <Row label="Astronomický úsvit" value={formatTime(data.sunMoon.dawnAstro)} />
              </div>
              <div>
                <div className="mb-2 flex items-center gap-3 rounded-xl border border-border/50 bg-background/40 p-3">
                  <MoonGlyph angle={data.sunMoon.moonPhaseAngle} size={48} />
                  <div>
                    <p className="text-sm font-semibold">{data.sunMoon.moonPhaseName}</p>
                    <p className="text-xs text-muted-foreground">
                      osvetlenie {(data.sunMoon.moonIllumination * 100).toFixed(0)} %
                    </p>
                  </div>
                </div>
                <Row label="Východ Mesiaca" value={formatTime(data.sunMoon.moonrise)} />
                <Row label="Západ Mesiaca" value={formatTime(data.sunMoon.moonset)} />
                {data.quarters.map((q) => (
                  <Row key={q.time.toISOString()} label={q.name} value={formatDateTime(q.time)} />
                ))}
              </div>
            </div>
          </Card>

          <Card title="Meteorické roje" icon={<Stars className="h-5 w-5 text-primary" />}>
            <ul className="space-y-2">
              {data.showers.map((s) => (
                <li
                  key={s.shower.name + s.peak.toISOString()}
                  className="rounded-xl border border-border/50 bg-background/40 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">
                      {s.shower.name}
                      {s.active && (
                        <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                          práve prebieha
                        </span>
                      )}
                    </p>
                    <span className="text-xs text-muted-foreground">
                      maximum {formatDateTime(s.peak)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    až {s.shower.zhr} meteorov/h · radiant {s.shower.radiant} · podmienky{" "}
                    <span className="font-medium text-foreground">{s.condition}</span> (Mesiac{" "}
                    {(s.moonIllumination * 100).toFixed(0)} %)
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{s.shower.note}</p>
                </li>
              ))}
            </ul>
          </Card>

          {data.localEclipse && (
            <div className="lg:col-span-2">
              <Card
                title={`${data.localEclipse.kind} — ${formatDateTime(data.localEclipse.date)}`}
                icon={<Eclipse className="h-5 w-5 text-primary" />}
              >
                <p className="mb-3 text-sm text-muted-foreground">
                  Miestne okolnosti pre krajské mestá. Časy sú v miestnom čase; Slnko bude nízko nad
                  obzorom, preto treba voľný výhľad na severozápad až západ.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3 font-medium">Mesto</th>
                        <th className="py-2 pr-3 font-medium">Začiatok</th>
                        <th className="py-2 pr-3 font-medium">Maximum</th>
                        <th className="py-2 pr-3 font-medium">Koniec / západ Slnka</th>
                        <th className="py-2 font-medium">Zakrytie</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.localEclipse.rows.map((r) => (
                        <tr key={r.place.id} className="border-b border-border/30 last:border-0">
                          <td className="py-2 pr-3 font-semibold">{r.place.name}</td>
                          <td className="py-2 pr-3">{formatTime(r.begin)}</td>
                          <td className="py-2 pr-3">
                            {formatTime(r.peak)}
                            {r.peakAltitude <= 0 && (
                              <span className="ml-1 text-xs text-muted-foreground">
                                {" "}
                                (Slnko už pod obzorom)
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-3">
                            {r.endsBeforeSunset
                              ? formatTime(r.end)
                              : `západ Slnka ${formatTime(r.sunset)}`}
                          </td>
                          <td className="py-2 font-semibold">
                            {(r.obscuration * 100).toFixed(0)} %
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Uvedené zakrytie platí pre maximum fázy. Ak Slnko zapadne pred maximom, pozorovať
                  sa dá len časť úkazu do západu Slnka. Nikdy nepozeraj na Slnko bez certifikovaného
                  filtra na zatmenie.
                </p>
              </Card>
            </div>
          )}

          <Card title="Zatmenia" icon={<Eclipse className="h-5 w-5 text-primary" />}>
            <ul className="space-y-2">
              {data.eclipses.map((e) => (
                <li
                  key={e.type + e.time.toISOString()}
                  className="rounded-xl border border-border/50 bg-background/40 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{e.kind}</p>
                    <span className="text-xs text-muted-foreground">{formatDateTime(e.time)}</span>
                  </div>
                  <p
                    className={`mt-1 text-xs ${e.visible ? "text-primary" : "text-muted-foreground"}`}
                  >
                    {e.detail}
                  </p>
                </li>
              ))}
              {data.eclipses.length === 0 && (
                <li className="text-sm text-muted-foreground">Žiadne najbližšie zatmenia.</li>
              )}
            </ul>
          </Card>

          <Card title="Planéty a konjunkcie" icon={<Orbit className="h-5 w-5 text-primary" />}>
            <div className="mb-4">
              <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
                Viditeľnosť planét
              </p>
              {data.planets.map((p) => (
                <Row
                  key={p.name}
                  label={`${p.name} (mag ${p.magnitude.toFixed(1)})`}
                  value={p.best}
                />
              ))}
            </div>
            <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
              Blízke zoskupenia (45 dní)
            </p>
            <ul className="space-y-1.5">
              {data.conjunctions.map((c) => (
                <li
                  key={c.a + c.b + c.time.toISOString()}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="flex items-center gap-1.5">
                    <Moon className="h-3.5 w-3.5 text-muted-foreground" />
                    {c.a} a {c.b}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(c.time)} · {c.separation.toFixed(1)}°
                  </span>
                </li>
              ))}
              {data.conjunctions.length === 0 && (
                <li className="text-sm text-muted-foreground">
                  V najbližších týždňoch bez výrazných zoskupení.
                </li>
              )}
            </ul>
          </Card>
        </div>
      )}

      <p className="mt-6 text-xs text-muted-foreground">
        Časy sú v slovenskom čase a platia pre zvolené miesto – predvolene okres z tvojho profilu.
        Poloha zo zariadenia sa použije len na výpočet a nikam sa neposiela. Výpočty sú orientačné.
      </p>
    </div>
  );
}
