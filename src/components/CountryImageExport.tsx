import ExportOptions from "@/components/ExportOptions";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import {
  countryImageFilename,
  renderCountryTemperatureImage,
  renderCountryWindImage,
  type CountryGust,
  type ImgCountry,
} from "@/lib/country-image";
import { renderReportsImage, reportsImageFilename } from "@/lib/report-image";
import { renderReportsStoryImage } from "@/lib/report-image-story";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import { getHuStations } from "@/lib/hu-stations.functions";
import { getPlStations } from "@/lib/pl-stations.functions";
import { loadCountryExportStations } from "@/lib/country-export-stations";
import { listReports, type Report } from "@/lib/reports.functions";

import { WIND_LEVELS } from "@/lib/wind-constants";
import type { StationReading } from "@/lib/station-types";

type Kind = "teploty" | "vietor" | "hlasenia";

const LABEL: Record<Kind, string> = {
  teploty: "Teplota vzduchu ako obrázok",
  vietor: "Vietor ako obrázok",
  hlasenia: "Hlásenia ako obrázok",
};

/** Stiahnutie brandovanej grafiky pre Česko, Rakúsko, Maďarsko a Poľsko. */
export default function CountryImageExport({
  country,
  kind,
  stations,
}: {
  country: ImgCountry;
  kind: Kind;
  /** Ak už stránka stanice načítala, použijú sa priamo. */
  stations?: StationReading[];
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [reportList, setReportList] = useState<Report[]>([]);

  const fetchCz = useServerFn(getCzStations);
  const fetchAt = useServerFn(getAtStations);
  const fetchHu = useServerFn(getHuStations);
  const fetchPl = useServerFn(getPlStations);
  const fetchReports = useServerFn(listReports);

  const loadStations = () =>
    loadCountryExportStations(
      country,
      {
        // obrázky smú obsahovať len skutočné merania, nie modelový odhad pri výpadku zdroja
        CZ: async () => {
          const cz = await fetchCz({});
          if (cz.estimated)
            throw new Error("ČHMÚ momentálne nezverejňuje merania – obrázok z odhadu nevytvárame.");
          return cz;
        },
        AT: () => fetchAt({}),
        HU: () => fetchHu({}),
        PL: () => fetchPl({}),
      },
      stations,
    );

  const generate = async () => {
    setBusy(true);
    try {
      let result: { dataUrl: string; blob: Blob };
      if (kind === "teploty") {
        result = await renderCountryTemperatureImage(country, await loadStations());
      } else if (kind === "vietor") {
        const all = await loadStations();
        const allGusts: CountryGust[] = all
          .filter(
            (s) =>
              typeof s.lat === "number" && typeof s.lon === "number" && typeof s.gust === "number",
          )
          .map((s) => ({
            name: s.name,
            lat: s.lat as number,
            lon: s.lon as number,
            gust: s.gust as number,
          }));
        const gusts: CountryGust[] = all
          .filter(
            (s) =>
              typeof s.lat === "number" &&
              typeof s.lon === "number" &&
              typeof s.gust === "number" &&
              (s.gust ?? 0) >= WIND_LEVELS.report,
          )
          .map((s) => ({
            name: s.name,
            lat: s.lat as number,
            lon: s.lon as number,
            gust: s.gust as number,
          }));
        result = await renderCountryWindImage(country, gusts, allGusts);
      } else {
        const reports = await fetchReports({ data: { country } });
        setReportList(reports as Report[]);
        result = await renderReportsImage(reports as Report[], undefined, country);
      }

      setPreview(result);
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void generate()}>
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Stiahnuť obrázok
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{LABEL[kind]}</DialogTitle>
            <DialogDescription>
              Náhľad grafiky. Stiahnuť môžete vo formáte pre Facebook (1200 × 1200) alebo pre
              Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          <ExportOptions
            kind={kind === "teploty" ? "temp" : kind === "vietor" ? "wind" : "reports"}
            onChange={generate}
            simple={kind === "hlasenia"}
          />
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={
                kind === "hlasenia"
                  ? reportsImageFilename(country)
                  : countryImageFilename(country, kind)
              }
              renderStory={
                kind === "hlasenia" ? () => renderReportsStoryImage(reportList, country) : undefined
              }
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
