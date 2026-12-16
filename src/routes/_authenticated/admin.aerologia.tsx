import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2Icon } from "lucide-react";
import { getSounding, getLatestSounding, getSoundingComparison } from "@/lib/sounding.functions";
import { SOUNDING_STATIONS, DEFAULT_SOUNDING_STATION } from "@/lib/sounding-stations";
import { bulkShear, parcelStats } from "@/lib/sounding-math";
import { buildSoundingInterpretation, summarizeSounding } from "@/lib/sounding-analysis";
import { Button } from "@/components/ui/button";
import SkewTChart from "@/components/SkewTChart";
import SkewTHodograph from "@/components/SkewTHodograph";
import SoundingImageExport from "@/components/SoundingImageExport";

export const Route = createFileRoute("/_authenticated/admin/aerologia")({
  component: AerologyPage,
  head: () => ({
    meta: [
      { title: "Aerologické merania | Severe Weather Slovakia" },
      {
        name: "description",
        content: "Skew-T diagramy rádiosondáží zo strednej Európy pre administrátorov.",
      },
      { property: "og:title", content: "Aerologické merania | Severe Weather Slovakia" },
      {
        property: "og:description",
        content: "Skew-T diagramy rádiosondáží zo strednej Európy pre administrátorov.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function fmtDay(day: string): string {
  const [y, m, d] = day.split("-");
  return `${Number(d)}. ${Number(m)}. ${y}`;
}

function AerologyPage() {
  const [stationId, setStationId] = useState(DEFAULT_SOUNDING_STATION);
  const [day, setDay] = useState(todayUtc());
  const [hour, setHour] = useState(12);
  const [latest, setLatest] = useState(true);

  const fetchOne = useServerFn(getSounding);
  const fetchLatest = useServerFn(getLatestSounding);
  const fetchComparison = useServerFn(getSoundingComparison);

  const query = useQuery({
    queryKey: ["sounding", stationId, latest ? "latest" : `${day}-${hour}`],
    queryFn: () =>
      latest ? fetchLatest({ data: { stationId } }) : fetchOne({ data: { stationId, day, hour } }),
    staleTime: 15 * 60 * 1000,
    retry: false,
  });

  const data = query.data;

  const comparisonQuery = useQuery({
    queryKey: ["sounding-comparison", data?.stationId, data?.day, data?.hour],
    queryFn: () =>
      fetchComparison({
        data: {
          stationId: data?.stationId ?? stationId,
          day: data?.day ?? day,
          hour: data?.hour ?? hour,
        },
      }),
    enabled: Boolean(data?.available),
    staleTime: 15 * 60 * 1000,
    retry: false,
  });

  // Po načítaní „posledného dostupného“ zosúladíme dátum a termín v ovládacích prvkoch.
  useEffect(() => {
    if (!latest || !data?.available) return;
    setDay(data.day);
    setHour(data.hour);
  }, [latest, data?.available, data?.day, data?.hour]);

  const levels = data?.levels ?? [];

  const derived = useMemo(() => {
    if (!levels.length) return null;
    const stats = parcelStats(levels);
    return {
      cape: stats ? Math.round(stats.cape) : null,
      cin: stats ? Math.round(stats.cin) : null,
      lclP: stats ? Math.round(stats.lclP) : null,
      lfcP: stats?.lfcP ? Math.round(stats.lfcP) : null,
      elP: stats?.elP ? Math.round(stats.elP) : null,
      shear1: bulkShear(levels, 1000),
      shear6: bulkShear(levels, 6000),
    };
  }, [levels]);

  const comparisonSummaries = useMemo(
    () => (comparisonQuery.data ?? []).map(summarizeSounding),
    [comparisonQuery.data],
  );
  const interpretation = useMemo(
    () => (data?.available ? buildSoundingInterpretation(data, comparisonSummaries) : null),
    [data, comparisonSummaries],
  );

  return (
    <div className="mx-auto w-full max-w-[1600px] px-3 py-8 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight">Aerologické merania</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Vertikálny profil atmosféry (Skew-T) z rádiosondáží strednej Európy.
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-border/60 bg-card/50 p-4">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Stanica
          <select
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            className="rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
          >
            {SOUNDING_STATIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.country})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Dátum (UTC)
          <input
            type="date"
            value={day}
            max={todayUtc()}
            onChange={(e) => {
              setDay(e.target.value);
              setLatest(false);
            }}
            className="rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
          />
        </label>

        <div className="flex gap-2">
          {[0, 12].map((h) => (
            <Button
              key={h}
              size="sm"
              variant={!latest && hour === h ? "default" : "outline"}
              onClick={() => {
                setHour(h);
                setLatest(false);
              }}
            >
              {String(h).padStart(2, "0")}Z
            </Button>
          ))}
          <Button
            size="sm"
            variant={latest ? "default" : "outline"}
            disabled={query.isFetching}
            onClick={() => {
              if (latest) void query.refetch();
              else setLatest(true);
            }}
          >
            {latest && query.isFetching ? (
              <Loader2Icon className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : null}
            Posledné dostupné
          </Button>
        </div>
      </div>

      {query.isLoading ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2Icon className="h-4 w-4 animate-spin" /> Načítavam meranie…
        </div>
      ) : query.isError ? (
        <p className="mt-8 text-sm text-destructive">
          Meranie sa nepodarilo načítať. Skús to prosím o chvíľu znova.
        </p>
      ) : data && !data.available ? (
        <p className="mt-8 rounded-lg border border-border/60 bg-card/50 p-4 text-sm text-muted-foreground">
          Pre zvolený termín zatiaľ nie je meranie zverejnené. Sondáž býva dostupná 1–3 hodiny po
          termíne (00 a 12 UTC) — skús starší dátum alebo „Posledné dostupné“.
        </p>
      ) : data ? (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {data.stationTitle || stationId} · {String(data.hour).padStart(2, "0")} UTC{" "}
              {fmtDay(data.day)}
            </h2>
            <SoundingImageExport data={data} comparisons={comparisonSummaries} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card p-3">
              <SkewTChart levels={levels} />
              <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-muted-foreground">
                <span className="font-medium text-destructive">teplota</span>
                <span className="font-medium text-success">rosný bod</span>
                <span>prerušovane: dráha častice</span>
                <span>červená plocha: CAPE · modrá: CIN</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-card p-3">
                <h3 className="mb-2 text-sm font-semibold">Hodograf (m/s, do 10 km)</h3>
                <SkewTHodograph levels={levels} />
              </div>

              <div className="rounded-lg border border-border bg-card p-3">
                <h3 className="mb-2 text-sm font-semibold">Vypočítané parametre</h3>
                <dl className="space-y-1 text-sm">
                  <Row
                    label="CAPE (povrch)"
                    value={derived?.cape != null ? `${derived.cape} J/kg` : "—"}
                  />
                  <Row label="CIN" value={derived?.cin != null ? `${derived.cin} J/kg` : "—"} />
                  <Row label="LCL" value={derived?.lclP ? `${derived.lclP} hPa` : "—"} />
                  <Row label="LFC" value={derived?.lfcP ? `${derived.lfcP} hPa` : "—"} />
                  <Row label="EL" value={derived?.elP ? `${derived.elP} hPa` : "—"} />
                  <Row
                    label="Strih 0–1 km"
                    value={derived?.shear1 != null ? `${derived.shear1.toFixed(1)} m/s` : "—"}
                  />
                  <Row
                    label="Strih 0–6 km"
                    value={derived?.shear6 != null ? `${derived.shear6.toFixed(1)} m/s` : "—"}
                  />
                </dl>
              </div>
            </div>
          </div>

          {data.indices.length ? (
            <div className="mt-4 rounded-xl border border-border/60 bg-card/50 p-3">
              <h3 className="mb-2 text-sm font-semibold">Indexy zo sondáže</h3>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {data.indices.map((i) => (
                  <div
                    key={i.code}
                    className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border/40 py-1"
                  >
                    <span
                      className="min-w-0 flex-1 break-words text-muted-foreground"
                      title={i.label}
                    >
                      {i.label}
                    </span>
                    <span className="shrink-0 font-medium">{i.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <section
            className="mt-4 border-t border-border pt-5"
            aria-labelledby="sounding-interpretation-title"
          >
            <h3 id="sounding-interpretation-title" className="text-base font-semibold">
              Vyhodnotenie merania
            </h3>
            {interpretation ? (
              <div className="mt-2 space-y-2 text-sm leading-6 text-muted-foreground">
                {interpretation.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            ) : null}
            {comparisonQuery.isFetching ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2Icon className="h-3.5 w-3.5 animate-spin" /> Porovnávam okolité sondáže…
              </p>
            ) : null}
          </section>

          <p className="mt-4 text-xs text-muted-foreground">
            Zdroj dát: University of Wyoming — Upper Air Soundings (rádiosondáž, BUFR).
          </p>
        </>
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border/40 py-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
