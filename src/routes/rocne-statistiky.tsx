import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { CalendarRangeIcon, Loader2Icon } from "lucide-react";
import StationYearStats from "@/components/StationYearStats";
import { usePageView } from "@/components/ViewCounter";
import { SHMU_STATIONS } from "@/lib/shmu-stations";
import { defaultYear, FIRST_YEAR } from "@/lib/station-climate";
import { getStationClimate } from "@/lib/station-climate.functions";

const DESCRIPTION =
  "Teplota, zrážky a slnečný svit na slovenských meteostaniciach za celý rok a porovnanie s minulým rokom alebo s inou stanicou.";
const LAST = "sws-climate-station";
const DEFAULT_STATION = 11934; // Poprad

const STATIONS = [...SHMU_STATIONS].sort((a, b) => a.name.localeCompare(b.name, "sk"));
const stationId = (v: unknown): number | undefined => {
  const id = Number(v);
  return SHMU_STATIONS.some((s) => s.id === id) ? id : undefined;
};
const nameOf = (id: number) => SHMU_STATIONS.find((s) => s.id === id)!.name;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });

type Search = { stanica?: number; rok?: number; s?: number };

export const Route = createFileRoute("/rocne-statistiky")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const stanica = stationId(search["stanica"]);
    const s = stationId(search["s"]);
    const rok = Number(search["rok"]);
    return {
      ...(stanica ? { stanica } : {}),
      ...(Number.isInteger(rok) && rok >= FIRST_YEAR && rok <= Number(today().slice(0, 4))
        ? { rok }
        : {}),
      ...(s && s !== stanica ? { s } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Ročné štatistiky meteostaníc — Severe Weather Slovakia" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Ročné štatistiky meteostaníc — SWS" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/rocne-statistiky" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/rocne-statistiky" }],
  }),
  component: YearStatsPage,
});

const SELECT =
  "mt-1 block h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-foreground sm:text-sm";

function YearStatsPage() {
  usePageView("page", "rocne-statistiky");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const now = today();
  const id = search.stanica ?? DEFAULT_STATION;
  const year = search.rok ?? defaultYear(now);
  const other = search.s ?? null;

  // bez stanice v adrese otvoríme tú, ktorú si človek pozeral naposledy
  useEffect(() => {
    if (search.stanica) {
      try {
        localStorage.setItem(LAST, String(search.stanica));
      } catch {
        /* súkromný režim */
      }
      return;
    }
    let last: number | undefined;
    try {
      last = stationId(localStorage.getItem(LAST));
    } catch {
      /* súkromný režim */
    }
    if (last) void navigate({ search: (p) => ({ ...p, stanica: last }), replace: true });
  }, [search.stanica, navigate]);

  const fetchClimate = useServerFn(getStationClimate);
  const query = (station: number) => ({
    queryKey: ["station-climate", station, year],
    queryFn: () => fetchClimate({ data: { id: station, year } }),
    staleTime: 30 * 60_000,
  });
  const main = useQuery(query(id));
  const second = useQuery({ ...query(other ?? id), enabled: other != null });

  const change = (patch: Partial<Record<keyof Search, number | undefined>>) =>
    void navigate({
      search: (p) => {
        const next: Search = { stanica: id };
        for (const [k, v] of Object.entries({ ...p, ...patch }))
          if (v != null) next[k as keyof Search] = v;
        return next;
      },
      replace: true,
      resetScroll: false,
    });

  const years = Array.from(
    { length: Number(now.slice(0, 4)) - FIRST_YEAR + 1 },
    (_, i) => Number(now.slice(0, 4)) - i,
  );
  const yesterday = new Date(Date.parse(`${now}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);
  const ofYear = (d: typeof main.data, y: number) =>
    (d?.days ?? []).filter((x) => x.day.startsWith(`${y}-`));

  const loading = main.isPending || (other != null && second.isPending);
  const error = main.error ?? (other != null ? second.error : null);
  const days = ofYear(main.data, year);
  const versus = other != null ? ofYear(second.data, year) : ofYear(main.data, year - 1);
  const official = main.data?.official;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CalendarRangeIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Ročné štatistiky</h1>
          <p className="text-sm text-muted-foreground">
            Aký bol rok na tvojej meteostanici v porovnaní s minulým
          </p>
        </div>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-[2fr_1fr_2fr]">
        <label className="text-xs text-muted-foreground">
          Meteostanica
          <select
            className={SELECT}
            value={id}
            onChange={(e) => {
              const next = Number(e.target.value);
              change({ stanica: next, ...(next === other ? { s: undefined } : {}) });
            }}
          >
            {STATIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">
          Rok
          <select
            className={SELECT}
            value={year}
            onChange={(e) => change({ rok: Number(e.target.value) })}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">
          Porovnať s
          <select
            className={SELECT}
            value={other ?? ""}
            onChange={(e) => change({ s: e.target.value ? Number(e.target.value) : undefined })}
          >
            <option value="">minulým rokom</option>
            {STATIONS.filter((s) => s.id !== id).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="mt-10 flex justify-center">
          <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Štatistiky sa nepodarilo načítať. Skús to o chvíľu znova.
        </p>
      ) : !official || !days.length ? (
        <p className="mt-6 rounded-xl border border-border/60 bg-card/50 p-4 text-sm text-muted-foreground">
          Pre túto stanicu a rok zatiaľ nemáme údaje. Skús iný rok alebo inú stanicu.
        </p>
      ) : (
        <>
          {!versus.length ? (
            <p className="mt-4 text-sm text-muted-foreground">
              {other != null
                ? `Pre stanicu ${nameOf(other)} za tento rok údaje nemáme.`
                : `Údaje máme od roku ${FIRST_YEAR}, preto tento rok nie je s čím porovnať.`}
            </p>
          ) : null}
          <StationYearStats
            name={nameOf(id)}
            last={yesterday}
            official={official}
            a={{ label: other != null ? nameOf(id) : String(year), year, days }}
            b={
              versus.length
                ? other != null
                  ? { label: nameOf(other), year, days: versus }
                  : { label: String(year - 1), year: year - 1, days: versus }
                : null
            }
          />
        </>
      )}
    </div>
  );
}
