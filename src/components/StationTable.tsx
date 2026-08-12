import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Search, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getSkObservations } from "@/lib/observations.functions";
import { useFavoriteStations } from "@/hooks/useFavoriteStations";
import StationDetailCard from "@/components/StationDetailCard";
import StationDetailDialog from "@/components/StationDetailDialog";
import type { StationReading } from "@/lib/station-types";
import { DataError, EmptyState, SkeletonList } from "@/components/DataState";

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function tempClass(t: number): string {
  if (t <= 0) return "text-sky-400";
  if (t <= 10) return "text-cyan-400";
  if (t <= 18) return "text-emerald-400";
  if (t <= 25) return "text-amber-400";
  if (t <= 32) return "text-orange-400";
  return "text-red-400";
}

export default function StationTable() {
  const fetchObs = useServerFn(getSkObservations);
  const [q, setQ] = useState("");
  const { favorites, toggle, isFavorite } = useFavoriteStations();
  const [detail, setDetail] = useState<StationReading | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const rows = useMemo(() => {
    const list = [...(data ?? [])].sort((a, b) => b.temp - a.temp);
    const needle = norm(q);
    return needle ? list.filter((r) => norm(r.name).includes(needle)) : list;
  }, [data, q]);

  const obsTime = data?.[0]?.obsTime ? new Date(data[0].obsTime) : null;

  const favRows = useMemo(
    () => (data ?? []).filter((r) => favorites.includes(r.id)),
    [data, favorites],
  );

  return (
    <>
      {favRows.length > 0 && (
        <section className="mb-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 className="mb-3 text-lg font-semibold">Obľúbené stanice</h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {favRows.map((r) => (
              <StationDetailCard key={r.id} r={r} onToggle={() => toggle(r.id)} />
            ))}
          </div>
        </section>
      )}
      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Aktuálne teploty — meteostanice SHMÚ</h2>
            <p className="text-xs text-muted-foreground">
              {rows.length} staníc
              {obsTime
                ? ` · meranie ${obsTime.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" })}`
                : ""}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Klikni na stanicu pre detail — všetky namerané veličiny, priebeh za 24 hodín a
              rekordy. Hviezdičkou si ju pridáš medzi obľúbené.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Hľadať stanicu…"
              className="pl-9"
            />
          </div>
        </div>

        {isLoading ? (
          <SkeletonList rows={12} />
        ) : isError ? (
          <DataError description="Merania zo SHMÚ sú momentálne nedostupné. Skúste to o chvíľu znova." />
        ) : rows.length === 0 ? (
          <EmptyState
            title="Žiadna stanica nezodpovedá hľadaniu"
            description="Skúste iný názov alebo vymažte vyhľadávanie."
          />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/40 px-3 py-2 transition-colors hover:border-primary/60"
              >
                <button
                  type="button"
                  onClick={() => toggle(r.id)}
                  aria-label={
                    isFavorite(r.id)
                      ? `Odstrániť ${r.name} z obľúbených`
                      : `Pridať ${r.name} medzi obľúbené`
                  }
                  aria-pressed={isFavorite(r.id)}
                  className={
                    isFavorite(r.id)
                      ? "text-amber-400"
                      : "text-muted-foreground hover:text-amber-400"
                  }
                >
                  <Star className={`h-4 w-4 ${isFavorite(r.id) ? "fill-current" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setDetail(r)}
                  className="flex flex-1 items-center justify-between gap-2 text-left"
                  aria-label={`Zobraziť detail stanice ${r.name}`}
                >
                  <span className="flex-1 truncate text-sm">{r.name}</span>
                  <span className={`text-sm font-semibold ${tempClass(r.temp)}`}>
                    {r.temp.toFixed(1)}°C
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <StationDetailDialog
        reading={detail}
        open={detail != null}
        onOpenChange={(o) => !o && setDetail(null)}
        isFavorite={detail ? isFavorite(detail.id) : false}
        onToggleFavorite={() => detail && toggle(detail.id)}
      />
    </>
  );
}
