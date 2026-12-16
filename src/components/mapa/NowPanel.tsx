import { CloudRain, ChevronRight, MapPin, Zap } from "lucide-react";
import type { Report } from "@/lib/reports.functions";
import type { LayerKey } from "@/components/mapa/layer-keys";
import { useT } from "@/i18n";
import { javLabel } from "@/lib/jav-i18n";
import ReportsLoadNotice from "@/components/ReportsLoadNotice";

/** Bočný panel „Teraz na Slovensku“ — tri rýchle ukazovatele, každý prepne vrstvu. */
export default function NowPanel({
  storms,
  strikes,
  reports,
  onLayer,
  reportsPending,
  reportsError,
  reportsFetching,
  retryReports,
}: {
  storms: number;
  strikes: number;
  reports: Report[];
  onLayer: (layer: LayerKey) => void;
  reportsPending: boolean;
  reportsError: boolean;
  reportsFetching: boolean;
  retryReports: () => unknown;
}) {
  const t = useT();
  const rows = [
    {
      key: "blesky" as const,
      icon: CloudRain,
      tone: "text-orange-400",
      label:
        storms === 1
          ? t("map.now.stormsOne")
          : storms >= 2 && storms <= 4
            ? t("map.now.stormsFew", { count: storms })
            : t("map.now.stormsMany", { count: storms }),
    },
    {
      key: "blesky" as const,
      icon: Zap,
      tone: "text-yellow-400",
      label:
        strikes === 1
          ? t("map.now.lightningOne", { count: strikes })
          : strikes >= 2 && strikes <= 4
            ? t("map.now.lightningFew", { count: strikes })
            : t("map.now.lightningMany", { count: strikes }),
    },
    {
      key: "hlasenia" as const,
      icon: MapPin,
      tone: "text-primary",
      label:
        reportsPending || reportsError
          ? t("report.list.title")
          : reports.length === 1
            ? t("map.now.reportsOne", { count: reports.length })
            : reports.length >= 2 && reports.length <= 4
              ? t("map.now.reportsFew", { count: reports.length })
              : t("map.now.reportsMany", { count: reports.length }),
    },
  ];

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-border bg-card/70 p-3 backdrop-blur">
        <h2 className="mb-2 text-sm font-semibold">{t("map.now.title")}</h2>
        <ul className="space-y-1">
          {rows.map((r, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onLayer(r.key)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-accent/50"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background/70">
                  <r.icon className={`h-4 w-4 ${r.tone}`} />
                </span>
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-border bg-card/70 p-3 backdrop-blur">
        <h2 className="mb-2 text-sm font-semibold">{t("report.list.title")}</h2>
        {reportsPending || reportsError ? (
          <ReportsLoadNotice error={reportsError} retry={retryReports} fetching={reportsFetching} />
        ) : reports.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("map.now.noRecentReports")}</p>
        ) : (
          <ul className="space-y-2">
            {reports.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-2 text-xs">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-foreground">
                    {javLabel(r.typ_javu, t)}
                  </span>
                  <span className="block truncate text-muted-foreground">
                    {r.lokalita}
                    {r.okres ? ` · ${t("map.district")} ${r.okres}` : ""}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {new Date(r.created_at).toLocaleTimeString("sk-SK", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
