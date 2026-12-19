import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2Icon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getMyReporterStats,
  REPORTER_STATS_DAYS,
  type ReporterStats as Stats,
} from "@/lib/reporter-stats.functions";
import { styleForJav } from "@/lib/jav-style";

type Badge = { emoji: string; title: string; hint: string; got: boolean };

const STORM_TYPES = ["Krupobitie", "Tornádo / húľava", "Prívalový dážď", "Silný vietor"];

/** Odznaky počítané len z počtov – bez ukladania do DB. */
function badges(s: Stats): Badge[] {
  const storm = s.byType
    .filter((x) => STORM_TYPES.includes(x.typ))
    .reduce((a, x) => a + x.count, 0);
  return [
    { emoji: "🌱", title: "Prvé hlásenie", hint: "1 hlásenie", got: s.total >= 1 },
    { emoji: "👀", title: "Pozorovateľ", hint: "10 hlásení", got: s.total >= 10 },
    { emoji: "🛰️", title: "Reportér", hint: "50 hlásení", got: s.total >= 50 },
    { emoji: "📸", title: "Fotograf", hint: "5 hlásení s fotkou", got: s.photos >= 5 },
    { emoji: "🧭", title: "Cestovateľ", hint: "hlásenia z 5 okresov", got: s.districts >= 5 },
    { emoji: "⛈️", title: "Lovec búrok", hint: "5 hlásení búrkových javov", got: storm >= 5 },
    { emoji: "✅", title: "Potvrdený", hint: "hlásenie potvrdené meraním", got: s.confirmed >= 1 },
    { emoji: "📅", title: "Verný", hint: "hlásenia v 7 rôznych dňoch", got: s.activeDays >= 7 },
  ];
}

/** Profil reportéra – počty hlásení a odznaky za posledných 30 dní. */
export default function ReporterStats() {
  const fetchStats = useServerFn(getMyReporterStats);
  const { data, isPending, isError } = useQuery({
    queryKey: ["reporter-stats"],
    queryFn: () => fetchStats(),
    staleTime: 5 * 60_000,
  });

  return (
    <Card className="mb-6 border-border bg-surface">
      <CardHeader>
        <CardTitle className="text-xl text-foreground">Moje hlásenia</CardTitle>
        <p className="text-xs text-muted-foreground">posledných {REPORTER_STATS_DAYS} dní</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {isPending ? (
          <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : isError || !data ? (
          <p className="text-sm text-muted-foreground">Štatistiku sa nepodarilo načítať.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat value={data.total} label="hlásení" />
              <Stat value={data.photos} label="s fotkou" />
              <Stat value={data.districts} label="okresov" />
              <Stat value={data.confirmed} label="potvrdených" />
            </div>

            {data.byType.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {data.byType.map((x) => (
                  <li
                    key={x.typ}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card/60 px-2.5 py-1 text-xs"
                  >
                    <span aria-hidden>{styleForJav(x.typ).emoji}</span>
                    {x.typ}
                    <span className="font-semibold tabular-nums">{x.count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Zatiaľ žiadne hlásenie.{" "}
                <Link to="/hlasenia" className="text-primary hover:underline">
                  Pošli prvé
                </Link>{" "}
                – pomôžeš ostatným vidieť, čo sa deje vonku.
              </p>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold text-foreground">Odznaky</h3>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {badges(data).map((b) => (
                  <li
                    key={b.title}
                    title={b.hint}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                      b.got
                        ? "border-primary/50 bg-primary/10 text-foreground"
                        : "border-border text-muted-foreground opacity-60 grayscale"
                    }`}
                  >
                    <span className="text-lg" aria-hidden>
                      {b.emoji}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold">{b.title}</span>
                      <span className="block truncate text-[10px]">{b.hint}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg border border-border bg-card/60 px-3 py-2 text-center">
      <div className="text-2xl font-bold tabular-nums text-foreground">{value}</div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
