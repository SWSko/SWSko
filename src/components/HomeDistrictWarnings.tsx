import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { TriangleAlert } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { getDistrictWarnings } from "@/lib/district-warnings.functions";
import { activeJavs, JAVS, LEVEL_COLORS, levelLabels, type WarningJav, type WarningLevel } from "@/lib/district-warnings";

const WarningsMap = lazyRetry(() => import("@/components/WarningsMap"));

function fmt(iso: string | null) {
  return iso
    ? new Date(iso).toLocaleString("sk-SK", { timeZone: "Europe/Bratislava", dateStyle: "short", timeStyle: "short" })
    : "";
}

/** Zverejnené upozornenia SWS po okresoch navrchu úvodu. Bez zverejnených upozornení sa nezobrazí. */
export default function HomeDistrictWarnings() {
  const fetchWarnings = useServerFn(getDistrictWarnings);
  const { data } = useQuery({
    queryKey: ["district-warnings"],
    queryFn: () => fetchWarnings(),
    refetchInterval: 5 * 60_000,
  });
  const javs = data ? activeJavs(data) : [];
  const [picked, setPicked] = useState<WarningJav | null>(null);
  if (!data || !javs.length) return null;

  const jav = picked && javs.includes(picked) ? picked : javs[0]!;
  const layer = data.layers[jav]!;
  const labels = levelLabels(jav, layer);
  const used = new Set(Object.values(layer.districts));

  return (
    <section aria-labelledby="sws-warnings" className="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-6">
      <div className="rounded-2xl border border-orange-500/40 bg-orange-500/5 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="sws-warnings" className="flex items-center gap-2 text-lg font-bold">
            <TriangleAlert className="h-5 w-5 text-orange-500" aria-hidden="true" />
            Upozornenia SWS
          </h2>
          {data.valid_from || data.valid_to ? (
            <span className="text-xs text-muted-foreground">
              Platí {data.valid_from ? `od ${fmt(data.valid_from)} ` : ""}
              {data.valid_to ? `do ${fmt(data.valid_to)}` : ""}
            </span>
          ) : null}
        </div>

        {javs.length > 1 ? (
          <div role="group" aria-label="Jav" className="mb-3 flex flex-wrap gap-2">
            {javs.map((j) => (
              <button
                key={j}
                type="button"
                aria-pressed={j === jav}
                onClick={() => setPicked(j)}
                className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${j === jav ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/60"}`}
              >
                {JAVS[j].label}
              </button>
            ))}
          </div>
        ) : null}

        <WarningsMap districts={layer.districts} />

        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {([1, 2, 3] as WarningLevel[])
            .filter((l) => used.has(l))
            .map((l) => (
              <li key={l} className="flex items-center gap-2">
                <span aria-hidden="true" className="h-3.5 w-3.5 rounded-sm" style={{ background: LEVEL_COLORS[l] }} />
                {JAVS[jav].label}: {labels[l - 1]}
              </li>
            ))}
        </ul>
        {data.note ? <p className="mt-2 text-sm text-muted-foreground">{data.note}</p> : null}
      </div>
    </section>
  );
}
