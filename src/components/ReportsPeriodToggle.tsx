import { Loader2 } from "lucide-react";
import { REPORT_PERIODS, periodText, type ReportPeriod } from "@/lib/report-period";

/** Aktuálne hlásenia alebo všetky za posledných 3, 6 či 12 hodín. */
export function ReportsPeriodToggle({
  period,
  onChange,
  loading = false,
}: {
  period: ReportPeriod;
  onChange: (p: ReportPeriod) => void;
  loading?: boolean;
}) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <div
        role="group"
        aria-label="Obdobie hlásení"
        className="inline-flex rounded-lg border border-border bg-card/50 p-1"
      >
        {REPORT_PERIODS.map((h) => (
          <button
            key={h}
            type="button"
            aria-pressed={period === h}
            aria-label={h === 0 ? undefined : `Hlásenia ${periodText(h)}`}
            onClick={() => onChange(h)}
            className={`min-h-9 rounded-md px-3 text-sm font-semibold transition sm:px-4 ${
              period === h
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {h === 0 ? "Aktuálne" : `${h} h`}
          </button>
        ))}
      </div>
      {loading && (
        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-label="Načítavam hlásenia" />
      )}
    </div>
  );
}
