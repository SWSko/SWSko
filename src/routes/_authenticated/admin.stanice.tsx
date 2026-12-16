import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ActivityIcon } from "lucide-react";
import { Card, StatsPage } from "@/components/admin/StatsBits";
import { getStationHealth } from "@/lib/stats.functions";
import { HEALTH_RULES, type CountryHealth, type HealthStatus } from "@/lib/station-health";

export const Route = createFileRoute("/_authenticated/admin/stanice")({
  component: StationHealthPage,
  head: () => ({
    meta: [
      { title: "Stav staníc | Administrácia" },
      { name: "description", content: "Čerstvosť a úplnosť meraní staníc vo všetkých krajinách." },
      { name: "robots", content: "noindex" },
    ],
  }),
});

const COUNTRY_LABEL: Record<string, string> = {
  SK: "Slovensko · SHMÚ",
  CZ: "Česko · ČHMÚ",
  AT: "Rakúsko · GeoSphere",
  PL: "Poľsko · IMGW",
  HU: "Maďarsko · HungaroMet",
};
const DOT: Record<HealthStatus, string> = { ok: "#22c55e", late: "#f59e0b", down: "#ef4444" };

function age(min: number): string {
  if (min < 60) return `${min} min`;
  if (min < 48 * 60) return `${Math.floor(min / 60)} h ${min % 60} min`;
  return `${Math.round(min / 1440)} dní`;
}

function overall(c: CountryHealth): HealthStatus {
  if (c.total === 0 || c.down > c.total / 2) return "down";
  return c.down + c.late > c.total * 0.1 ? "late" : "ok";
}

function CountryCard({ c }: { c: CountryHealth }) {
  const rule = HEALTH_RULES[c.country];
  const status = overall(c);
  return (
    <Card>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold">
            {COUNTRY_LABEL[c.country] ?? c.country}
          </h2>
          <p className="text-xs text-muted-foreground">
            {c.newest
              ? `Najnovšie meranie ${new Date(c.newest).toLocaleString("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}`
              : "Za 48 hodín neprišlo žiadne meranie"}
          </p>
        </div>
        <span
          className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold text-black"
          style={{ background: DOT[status] }}
        >
          {status === "ok" ? "V poriadku" : status === "late" ? "Problémy" : "Výpadok"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {(
          [
            ["ok", "Čerstvé", c.ok],
            ["late", "Meškajú", c.late],
            ["down", "Výpadok", c.down],
          ] as const
        ).map(([key, label, n]) => (
          <div key={key} className="rounded-lg border border-border/60 bg-card/50 p-2">
            <div className="text-xl font-bold tabular-nums" style={{ color: DOT[key] }}>
              {n}
            </div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {c.total} staníc · čerstvé do {rule.freshMin} min, výpadok nad {rule.downMin} min
      </p>

      {c.problems.length > 0 && (
        <details
          className="group mt-3 border-t border-border/50 pt-3"
          open={c.problems.length <= 12}
        >
          <summary className="cursor-pointer list-none text-sm font-semibold">
            Stanice bez čerstvých údajov ({c.problems.length})
          </summary>
          <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {c.problems.slice(0, 60).map((s) => (
              <li
                key={s.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2"
              >
                <span className="h-2 w-2 rounded-full" style={{ background: DOT[s.status] }} />
                <span className="truncate">{s.name}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{age(s.ageMin)}</span>
              </li>
            ))}
          </ul>
          {c.problems.length > 60 && (
            <p className="mt-2 text-xs text-muted-foreground">
              …a ďalších {c.problems.length - 60}.
            </p>
          )}
        </details>
      )}

      {c.incomplete.length > 0 && (
        <details className="group mt-3 border-t border-border/50 pt-3">
          <summary className="cursor-pointer list-none text-sm font-semibold">
            Neúplné merania za 24 hodín ({c.incomplete.length})
          </summary>
          <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {c.incomplete.slice(0, 60).map((s) => (
              <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <span className="truncate">{s.name}</span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {s.coverage} %{s.missingTemp > 0 ? ` · ${s.missingTemp}× bez teploty` : ""}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {c.silent.length > 0 && (
        <p className="mt-3 border-t border-border/50 pt-3 text-sm">
          <span className="font-semibold">Úplne mlčia 48 hodín ({c.silent.length}):</span>{" "}
          <span className="text-muted-foreground">{c.silent.join(", ")}</span>
        </p>
      )}
    </Card>
  );
}

function StationHealthPage() {
  const fetchHealth = useServerFn(getStationHealth);
  const { data, isLoading, error } = useQuery({
    queryKey: ["station-health"],
    queryFn: () => fetchHealth(),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });

  return (
    <StatsPage
      icon={ActivityIcon}
      title="Stav staníc"
      desc="Či merania zo všetkých krajín prichádzajú načas a kompletné. Obnovuje sa každých 5 minút."
      loading={isLoading}
      error={!!error}
    >
      {data && (
        <>
          <div className="mt-6 grid gap-4">
            {data.countries.map((c) => (
              <CountryCard key={c.country} c={c} />
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Vychádza z meraní uložených za posledných 48 hodín. Úplnosť porovnáva počet meraní za 24
            hodín s bežným počtom pre danú krajinu. Stanica, ktorá mlčí dlhšie ako 48 hodín, zo
            zoznamu vypadne – na Slovensku ju vtedy nájdeš medzi mlčiacimi.
          </p>
        </>
      )}
    </StatsPage>
  );
}
