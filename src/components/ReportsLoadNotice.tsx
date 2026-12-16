import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";

export default function ReportsLoadNotice({
  error,
  retry,
  fetching,
}: {
  error: boolean;
  retry: () => unknown;
  fetching?: boolean;
}) {
  const t = useT();
  return (
    <div
      role={error ? "alert" : "status"}
      className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
    >
      {error ? (
        <>
          <span>{t("map.page.reports.loadError")}</span>
          <Button variant="outline" size="sm" disabled={fetching} onClick={() => void retry()}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" />
            {t("common.refresh")}
          </Button>
        </>
      ) : (
        <Loader2 aria-label="Načítavanie hlásení" className="h-5 w-5 animate-spin" />
      )}
    </div>
  );
}
