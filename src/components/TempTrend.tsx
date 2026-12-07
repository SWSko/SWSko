import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { fmtC } from "@/lib/format-num";

/** Prah, pod ktorým zmenu považujeme za šum senzora. */
const FLAT = 0.3;

/**
 * Zmena teploty za poslednú hodinu — šípka, hodnota a farba.
 * Ak dáta chýbajú, nezobrazí sa nič.
 *
 * - `compact` zobrazí len šípku (hodnota je v tooltip-e).
 * - `withLabel` doplní text "za hodinu".
 */
export default function TempTrend({
  delta,
  withLabel = false,
  compact = false,
  className = "",
}: {
  delta: number | undefined | null;
  withLabel?: boolean;
  compact?: boolean;
  className?: string;
}) {
  if (delta == null || !Number.isFinite(delta)) return null;

  const flat = Math.abs(delta) < FLAT;
  const up = delta > 0;
  const color = flat ? "text-muted-foreground" : up ? "text-orange-400" : "text-sky-400";
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  const value = flat
    ? "bez zmeny"
    : `${up ? "+" : "−"}${fmtC(Math.abs(delta))}`;

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${color} ${className}`}
      title={`Zmena teploty za poslednú hodinu: ${value}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {!compact ? (
        <>
          {value}
          {withLabel ? <span className="text-muted-foreground"> za hodinu</span> : null}
        </>
      ) : null}
    </span>
  );
}

