import { TriangleAlert } from "lucide-react";

/** Upozornenie, že namiesto meraní staníc sa zobrazuje modelový odhad (výpadok zdroja). */
export default function ModelEstimateNotice({
  source,
  className = "",
}: {
  source: string;
  className?: string;
}) {
  return (
    <p
      role="status"
      className={`grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm ${className}`}
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
      <span>
        {source} momentálne nezverejňuje merania staníc. Zobrazené hodnoty sú{" "}
        <strong>modelový odhad</strong> (Open-Meteo) pre polohy staníc, nie skutočné merania.
      </span>
    </p>
  );
}
