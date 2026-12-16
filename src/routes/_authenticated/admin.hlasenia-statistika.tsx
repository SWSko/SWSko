import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { FeatureCollection } from "geojson";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MessageSquareWarningIcon } from "lucide-react";
import OkresChoropleth from "@/components/OkresChoropleth";
import { BarList, Card, Kpi, StatsPage, Toggle, fmtNum } from "@/components/admin/StatsBits";
import { HEAT_SCALES } from "@/lib/heat";
import { getReportStats } from "@/lib/stats.functions";

export const Route = createFileRoute("/_authenticated/admin/hlasenia-statistika")({
  component: ReportStatsPage,
  head: () => ({
    meta: [
      { title: "Štatistika hlásení | Administrácia" },
      {
        name: "description",
        content: "Koľko hlásení ľudia posielajú, akého typu a z ktorých okresov.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type Kind = "manual" | "auto";
const TICK = { fontSize: 11, fill: "var(--muted-foreground)" };
const shortDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", { day: "numeric", month: "numeric" });

function ReportStatsPage() {
  const fetchStats = useServerFn(getReportStats);
  const [days, setDays] = useState<"7" | "30">("30");
  const [kind, setKind] = useState<Kind>("manual");
  const { data, isLoading, error } = useQuery({
    queryKey: ["report-stats", days],
    queryFn: () => fetchStats({ data: { days: Number(days) } }),
    staleTime: 5 * 60_000,
  });
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  useEffect(() => {
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then(setGeo)
      .catch(() => {});
  }, []);

  const total = (k: Kind) => (data?.days ?? []).reduce((s, d) => s + d[k], 0);
  const chart = useMemo(
    () => (data?.days ?? []).map((d) => ({ ...d, label: shortDay(d.day) })),
    [data],
  );
  const best = chart.reduce<(typeof chart)[number] | null>(
    (b, d) => (!b || d[kind] > b[kind] ? d : b),
    null,
  );
  const types = useMemo(
    () =>
      (data?.types ?? [])
        .filter((t) => t[kind] > 0)
        .sort((a, b) => b[kind] - a[kind])
        .map((t) => ({ label: t.typ, value: t[kind] })),
    [data, kind],
  );
  const okresy = useMemo(
    () => (data?.okresy ?? []).filter((o) => o[kind] > 0).sort((a, b) => b[kind] - a[kind]),
    [data, kind],
  );
  const skValues = useMemo(
    () =>
      Object.fromEntries(okresy.filter((o) => o.country === "SK").map((o) => [o.okres, o[kind]])),
    [okresy, kind],
  );
  const hours = useMemo(() => {
    const map = new Map((data?.hours ?? []).map((h) => [h.hour, h.manual]));
    return Array.from({ length: 24 }, (_, h) => ({ hour: `${h}`, manual: map.get(h) ?? 0 }));
  }, [data]);
  const silent = useMemo(() => {
    const seen = new Set(Object.keys(skValues));
    return (geo?.features ?? [])
      .map((f) => String(f.properties?.["name"] ?? ""))
      .filter((name) => name && !seen.has(name))
      .sort((a, b) => a.localeCompare(b, "sk"));
  }, [geo, skValues]);

  return (
    <StatsPage
      icon={MessageSquareWarningIcon}
      title="Štatistika hlásení"
      desc="Ako sa komunita zapája: koľko hlásení prichádza, akého typu, odkiaľ a kedy."
      loading={isLoading}
      error={!!error}
    >
      <div className="mt-6 flex flex-wrap gap-2">
        <Toggle
          label="Obdobie"
          value={days}
          onChange={setDays}
          options={[
            { value: "7", label: "7 dní" },
            { value: "30", label: "30 dní" },
          ]}
        />
        <Toggle
          label="Druh hlásení"
          value={kind}
          onChange={setKind}
          options={[
            { value: "manual", label: "Od ľudí" },
            { value: "auto", label: "Automatické" },
          ]}
        />
      </div>

      {data && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label="Hlásenia od ľudí"
              value={total("manual")}
              hint={`priemerne ${fmtNum(Math.round(total("manual") / Number(days)))} denne`}
            />
            <Kpi label="Prispievatelia" value={data.reporters} hint="rôzne mená autorov" />
            <Kpi label="Automatické" value={total("auto")} hint="zo staníc, radaru a bleskov" />
            <Kpi
              label="Najsilnejší deň"
              value={best ? shortDay(best.day) : "–"}
              {...(best ? { hint: `${fmtNum(best[kind])} hlásení` } : {})}
            />
          </div>

          <Card
            title={`${kind === "manual" ? "Hlásenia od ľudí" : "Automatické hlásenia"} po dňoch`}
            className="mt-4"
          >
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    opacity={0.5}
                    vertical={false}
                  />
                  <XAxis dataKey="label" tick={TICK} stroke="var(--border)" minTickGap={20} />
                  <YAxis tick={TICK} stroke="var(--border)" allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    cursor={{ fill: "var(--accent)", opacity: 0.3 }}
                    formatter={(v) => [fmtNum(Number(v)), "Hlásenia"]}
                  />
                  <Bar dataKey={kind} fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title="Podľa typu javu">
              <BarList rows={types} empty="Za obdobie bez hlásení." />
            </Card>
            <Card title="Podľa krajiny">
              <BarList
                rows={(data.countries ?? [])
                  .filter((c) => c[kind] > 0)
                  .sort((a, b) => b[kind] - a[kind])
                  .map((c) => ({ label: c.country, value: c[kind] }))}
                empty="Za obdobie bez hlásení."
              />
            </Card>
          </div>

          <Card title="Slovenské okresy podľa počtu hlásení" className="mt-4">
            {geo ? (
              <OkresChoropleth
                geo={geo}
                values={skValues}
                stops={HEAT_SCALES.reports}
                unit="hlásení"
              />
            ) : (
              <div className="aspect-[2/1] rounded-lg bg-muted/30" />
            )}
            <div className="mt-4 grid gap-x-8 gap-y-4 lg:grid-cols-2">
              <BarList
                rows={okresy
                  .slice(0, 15)
                  .map((o) => ({ label: o.okres, value: o[kind], note: o.country }))}
                empty="Za obdobie bez hlásení s okresom."
              />
              {kind === "manual" && silent.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold">
                    Okresy bez hlásenia od ľudí ({silent.length})
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground">{silent.join(", ")}</p>
                </div>
              )}
            </div>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title="Kedy ľudia hlásia (hodina dňa)">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hours} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                      opacity={0.5}
                      vertical={false}
                    />
                    <XAxis dataKey="hour" tick={TICK} stroke="var(--border)" interval={2} />
                    <YAxis tick={TICK} stroke="var(--border)" allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--card)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      cursor={{ fill: "var(--accent)", opacity: 0.3 }}
                      labelFormatter={(h) => `${h}:00 – ${h}:59`}
                      formatter={(v) => [fmtNum(Number(v)), "Hlásenia"]}
                    />
                    <Bar dataKey="manual" fill="var(--chart-2)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card title="Najaktívnejší prispievatelia">
              <BarList
                rows={data.top_reporters.map((r) => ({ label: r.name, value: r.n }))}
                empty="Za obdobie bez hlásení od ľudí."
              />
            </Card>
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            Počítajú sa aktuálne aj už vypršané hlásenia. Archív hlásení siaha najviac 30 dní
            dozadu, staršie obdobie preto nie je k dispozícii. Mená prispievateľov sú tie isté,
            ktoré sú verejne pri hláseniach.
          </p>
        </>
      )}
    </StatsPage>
  );
}
