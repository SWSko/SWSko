import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudRainIcon, Loader2Icon, ThermometerIcon, TrendingUpIcon } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import { getClimateRecent } from "@/lib/climate-anomaly.functions";
import {
  PERIOD_LABEL,
  REGION_LABEL,
  computeAnomalies,
  precipClass,
  tempClass,
  type ClimateNormals,
  type ClimatePeriod,
  type RegionAnomaly,
} from "@/lib/climate-anomaly";

const PERIODS: ClimatePeriod[] = ["7d", "30d", "month"];

export const Route = createFileRoute("/odchylky")({
  validateSearch: (search: Record<string, unknown>): { obdobie?: ClimatePeriod } => {
    const value = search["obdobie"];
    return PERIODS.includes(value as ClimatePeriod) ? { obdobie: value as ClimatePeriod } : {};
  },
  head: () => ({
    meta: [
      { title: "Odchýlka teploty a zrážok od normálu — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Bol posledný týždeň či mesiac na Slovensku teplejší alebo chladnejší ako zvyčajne? Odchýlka teploty a zrážok od normálu 1991–2020 po oblastiach.",
      },
      { property: "og:title", content: "Teplota a zrážky oproti normálu — SWS" },
      {
        property: "og:description",
        content: "Týždenná a mesačná odchýlka teploty a zrážok na Slovensku od normálu 1991–2020.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/odchylky" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/odchylky" }],
  }),
  component: AnomalyPage,
});

const n1 = new Intl.NumberFormat("sk-SK", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n0 = new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 0 });
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${n1.format(Math.abs(v))}`;
const skDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });

/** Vodorovný ukazovateľ: stred = normál. */
function Gauge({ ratio, color }: { ratio: number; color: string }) {
  const pos = Math.max(0, Math.min(1, ratio));
  return (
    <div className="relative mt-2 h-1.5 rounded-full bg-muted/50">
      <span className="absolute left-1/2 top-[-3px] h-3 w-px bg-muted-foreground/60" />
      <span
        className="absolute top-[-3px] h-3 w-3 -translate-x-1/2 rounded-full border-2 border-background"
        style={{ left: `${pos * 100}%`, background: color }}
      />
    </div>
  );
}

function AnomalyCard({
  title,
  data,
  big = false,
}: {
  title: string;
  data: RegionAnomaly;
  big?: boolean;
}) {
  const t = data.temp == null ? null : tempClass(data.temp);
  const p = data.precipPct == null ? null : precipClass(data.precipPct);
  return (
    <div className={`rounded-xl border border-border/60 bg-card/50 p-4 ${big ? "sm:p-6" : ""}`}>
      <h2 className={big ? "text-lg font-semibold" : "text-sm font-semibold"}>{title}</h2>
      <div className="mt-3 grid grid-cols-2 gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ThermometerIcon className="h-3.5 w-3.5 shrink-0" />
            Teplota
          </div>
          {data.temp == null || !t ? (
            <div className="mt-1 text-sm text-muted-foreground">Bez údajov</div>
          ) : (
            <>
              <div
                className={`mt-1 font-bold tabular-nums ${big ? "text-3xl sm:text-4xl" : "text-2xl"}`}
                style={{ color: t.color }}
              >
                {signed(data.temp)} °C
              </div>
              <div className="text-xs font-medium">{t.label}</div>
              <Gauge ratio={0.5 + data.temp / 10} color={t.color} />
            </>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CloudRainIcon className="h-3.5 w-3.5 shrink-0" />
            Zrážky
          </div>
          {data.precipPct == null || !p ? (
            <div className="mt-1 text-sm text-muted-foreground">Bez údajov</div>
          ) : (
            <>
              <div
                className={`mt-1 font-bold tabular-nums ${big ? "text-3xl sm:text-4xl" : "text-2xl"}`}
                style={{ color: p.color }}
              >
                {n0.format(data.precipPct)} %
              </div>
              <div className="text-xs font-medium">{p.label}</div>
              <Gauge ratio={data.precipPct / 200} color={p.color} />
            </>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {data.precip != null && data.precipNormal != null
          ? `Spadlo ${n1.format(data.precip)} mm, zvyčajne ${n1.format(data.precipNormal)} mm.`
          : ""}
        {data.obsMax != null && data.obsMin != null
          ? ` Stanice SHMÚ: priemerné maximum ${n1.format(data.obsMax)} °C, minimum ${n1.format(data.obsMin)} °C.`
          : ""}
      </p>
    </div>
  );
}

function AnomalyPage() {
  usePageView("page", "odchylky");
  const { obdobie } = Route.useSearch();
  const period: ClimatePeriod = obdobie ?? "7d";
  const navigate = Route.useNavigate();
  const fetchRecent = useServerFn(getClimateRecent);
  const recent = useQuery({
    queryKey: ["climate-recent"],
    queryFn: () => fetchRecent(),
    staleTime: 30 * 60_000,
  });
  const normals = useQuery({
    queryKey: ["climate-normals"],
    queryFn: async (): Promise<ClimateNormals> => {
      const res = await fetch("/data/sk-climate-normals.json");
      if (!res.ok) throw new Error("normals");
      return res.json();
    },
    staleTime: Infinity,
  });

  const result = useMemo(
    () =>
      recent.data && normals.data ? computeAnomalies(normals.data, recent.data, period) : null,
    [recent.data, normals.data, period],
  );
  const stations = useMemo(
    () => [...(result?.stations ?? [])].sort((a, b) => (b.temp ?? -99) - (a.temp ?? -99)),
    [result],
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <TrendingUpIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Teplota a zrážky oproti normálu
          </h1>
          <p className="text-sm text-muted-foreground">
            Bolo teplejšie alebo chladnejšie, suchšie alebo vlhkejšie ako zvyčajne? Porovnanie s
            normálom 1991–2020.
          </p>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div
          role="group"
          aria-label="Obdobie"
          className="inline-flex rounded-lg border border-border/60 p-0.5"
        >
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => navigate({ to: ".", search: { obdobie: p }, replace: true })}
              className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                period === p
                  ? "bg-primary/15 text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
        {result?.from && result.to && (
          <span className="text-sm text-muted-foreground">
            {skDate(result.from)} – {skDate(result.to)} · {result.days}{" "}
            {result.days === 1 ? "deň" : result.days < 5 ? "dni" : "dní"}
          </span>
        )}
      </div>

      {(recent.isLoading || normals.isLoading) && (
        <div className="mt-10 flex justify-center">
          <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {(recent.error || normals.error) && (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Odchýlky sa nepodarilo načítať. Skús to o chvíľu znova.
        </p>
      )}

      {result && (
        <>
          <div className="mt-4">
            <AnomalyCard title="Slovensko" data={result.slovakia} big />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {result.regions.map((r) => (
              <AnomalyCard
                key={r.region}
                title={`${REGION_LABEL[r.region]} · ${r.stations} staníc`}
                data={r}
              />
            ))}
          </div>

          <details className="group mt-4 rounded-xl border border-border/60 bg-card/40 p-4">
            <summary className="cursor-pointer list-none text-sm font-semibold">
              Jednotlivé miesta ({stations.length}){" "}
              <span className="text-xs font-normal text-muted-foreground group-open:hidden">
                – zobraziť
              </span>
            </summary>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_4.5rem_4rem] gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[minmax(0,1fr)_7rem_6rem_6rem_6rem]">
              <div className="text-xs text-muted-foreground">Miesto</div>
              <div className="hidden text-xs text-muted-foreground sm:block">Oblasť</div>
              <div className="text-right text-xs text-muted-foreground">Teplota</div>
              <div className="text-right text-xs text-muted-foreground">Zrážky</div>
              <div className="hidden text-right text-xs text-muted-foreground sm:block">Úhrn</div>
              {stations.map((s) => (
                <div key={s.id} className="contents">
                  <div className="truncate font-medium">{s.name}</div>
                  <div className="hidden truncate text-muted-foreground sm:block">
                    {REGION_LABEL[s.region]}
                  </div>
                  <div
                    className="text-right tabular-nums"
                    style={s.temp == null ? {} : { color: tempClass(s.temp).color }}
                  >
                    {s.temp == null ? "–" : `${signed(s.temp)} °C`}
                  </div>
                  <div
                    className="text-right tabular-nums"
                    style={s.precipPct == null ? {} : { color: precipClass(s.precipPct).color }}
                  >
                    {s.precipPct == null ? "–" : `${n0.format(s.precipPct)} %`}
                  </div>
                  <div className="hidden text-right tabular-nums text-muted-foreground sm:block">
                    {s.precip == null ? "–" : `${n1.format(s.precip)} mm`}
                  </div>
                </div>
              ))}
            </div>
          </details>

          <div className="mt-4 rounded-xl border border-border/60 bg-card/30 p-4 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">Ako to počítame</p>
            <p className="mt-1">
              Teplota je rozdiel priemernej dennej teploty (priemer denného maxima a minima) oproti
              dlhodobému priemeru tých istých dní v rokoch 1991–2020. Zrážky sú podiel úhrnu za
              obdobie a úhrnu, ktorý za rovnaké dni zvyčajne spadne (100 % = normál). Do obdobia
              vstupujú len ukončené dni, posledný je včerajšok.
            </p>
            <p className="mt-1">
              Súčasnosť aj normál pochádzajú z rovnakého zdroja – klimatickej reanalýzy ERA5
              (Copernicus/ECMWF, cez Open-Meteo) pre {normals.data?.stations.length ?? 23} miest na
              Slovensku. Nejde o oficiálne normály SHMÚ ani o údaje zo zrážkomerov, preto sú hodnoty
              orientačné – najmä zrážky pri lokálnych prehánkach a búrkach. Namerané maximá a minimá
              staníc SHMÚ uvádzame pre porovnanie.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
