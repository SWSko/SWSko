import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

/** Malá šípka s trendom teploty za posledné ~2 hodiny. */
export default function TempTrend({
  delta,
  className = "",
}: {
  delta: number | null | undefined;
  className?: string;
}) {
  if (delta === null || delta === undefined) return null;
  const rising = delta >= 0.3;
  const falling = delta <= -0.3;
  const Icon = rising ? ArrowUpRight : falling ? ArrowDownRight : Minus;
  const tone = rising ? "text-rose-400" : falling ? "text-sky-400" : "text-muted-foreground";
  const title = rising ? "Teplota stúpa" : falling ? "Teplota klesá" : "Teplota je stabilná";
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${tone} ${className}`} title={`${title} (${delta > 0 ? "+" : ""}${delta.toFixed(1)} °C / 2 h)`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {`${delta > 0 ? "+" : ""}${delta.toFixed(1)}°`}
    </span>
  );
}
