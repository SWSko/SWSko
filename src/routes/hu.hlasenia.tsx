import { useT } from "@/i18n";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { MapPin, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import CountryImageExport from "@/components/CountryImageExport";
import { useIsStaff } from "@/hooks/useIsStaff";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";
import ReportForm from "@/components/ReportForm";
import CountryReportsList from "@/components/CountryReportsList";
import { Plus } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const CountryReportsMap = lazyRetry(() => import("@/components/CountryReportsMap"));

export const Route = createFileRoute("/hu/hlasenia")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/hu/hlasenia" },
      { title: "Mapa hlásení počasia v Maďarsku — SWS" },
      {
        name: "description",
        content:
          "Aktuálne hlásenia počasia z Maďarska na mape okresov. Búrky, dážď, vietor či krupobitie nahlásite priamo z mapy.",
      },
      { property: "og:title", content: "Mapa hlásení počasia v Maďarsku — SWS" },
      { property: "og:description", content: "Aktuálne hlásenia počasia z Maďarska na mape." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/hu/hlasenia" }],
  }),
  component: HuReportsPage,
});

function HuReportsPage() {
  const t = useT();
  usePageView("page", "hu-hlasenia");
  const { isAdmin } = useIsStaff();
  const location = useLocation();
  const [formOpen, setFormOpen] = useState(false);
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="HU" />
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
          <MapPin className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.hu.reports.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("map.page.hu.reports.intro")}
          </p>
        </div>
      </header>

      {isAdmin ? (
        <div className="mb-4 flex justify-end">
          <CountryImageExport country="HU" kind="hlasenia" />
        </div>
      ) : null}

      <Suspense
        fallback={
          <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <CountryReportsMap country="HU" />
      </Suspense>

      <CountryReportsList country="HU" />

      <button
        type="button"
        onClick={() => setFormOpen(true)}
        aria-label={t("map.page.reports.addBtn")}
        className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition hover:scale-105 active:scale-95 sm:left-auto sm:right-6 sm:translate-x-0 sm:h-16 sm:w-16"
      >
        <Plus className="h-7 w-7" />
      </button>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("map.page.reports.addBtn")}</DialogTitle>
            <DialogDescription>
              {t("map.page.reports.formDesc")}
            </DialogDescription>
          </DialogHeader>
          <ReportForm country="HU" onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>

      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title={t("map.page.hu.reports.title") + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
