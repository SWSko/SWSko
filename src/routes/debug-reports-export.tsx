import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { renderReportsImage } from "@/lib/report-image";
import type { Report } from "@/lib/reports.functions";

const now = new Date().toISOString();

function makeReport(
  id: string,
  typ_javu: string,
  okres: string,
  lokalita: string,
  lat: number,
  lon: number,
): Report {
  return {
    id,
    typ_javu,
    okres,
    lokalita,
    lat,
    lon,
    text_hlasenia: null,
    obrazok_url: null,
    author_id: null,
    author_name: null,
    created_at: now,
    is_auto: false,
  };
}

// Mock list with many reports including storms to test the export layout.
const MOCK_REPORTS: Report[] = [
  makeReport("1", "Búrka", "Bratislava I", "Bratislava", 48.15, 17.11),
  makeReport("2", "Búrka", "Bratislava II", "Ružinov", 48.16, 17.17),
  makeReport("3", "Búrka", "Trnava", "Trnava", 48.38, 17.59),
  makeReport("4", "Búrka", "Nitra", "Nitra", 48.31, 18.09),
  makeReport("5", "Búrka", "Žilina", "Žilina", 49.22, 18.74),
  makeReport("6", "Silný dážď", "Senec", "Senec", 48.22, 17.4),
  makeReport("7", "Silný dážď", "Galanta", "Galanta", 48.19, 17.73),
  makeReport("8", "Silný dážď", "Malacky", "Malacky", 48.44, 17.02),
  makeReport("9", "Silný dážď", "Topoľčany", "Topoľčany", 48.55, 18.17),
  makeReport("10", "Silný dážď", "Prievidza", "Prievidza", 48.77, 18.62),
  makeReport("11", "Silný dážď", "Martin", "Martin", 49.07, 18.92),
  makeReport("12", "Silný dážď", "Poprad", "Poprad", 49.06, 20.3),
  makeReport("13", "Dážď", "Bratislava III", "Nové Mesto", 48.17, 17.13),
  makeReport("14", "Dážď", "Bratislava IV", "Záhorská Bystrica", 48.23, 17.05),
  makeReport("15", "Dážď", "Bratislava V", "Petržalka", 48.12, 17.11),
  makeReport("16", "Dážď", "Pezinok", "Pezinok", 48.29, 17.27),
  makeReport("17", "Dážď", "Dunajská Streda", "Dunajská Streda", 47.99, 17.61),
  makeReport("18", "Dážď", "Komárno", "Komárno", 47.76, 18.13),
  makeReport("19", "Dážď", "Levice", "Levice", 48.22, 18.6),
  makeReport("20", "Dážď", "Zlaté Moravce", "Zlaté Moravce", 48.38, 18.4),
  makeReport("21", "Dážď", "Banská Bystrica", "Banská Bystrica", 48.74, 19.14),
  makeReport("22", "Dážď", "Brezno", "Brezno", 48.8, 19.64),
  makeReport("23", "Dážď", "Košice I", "Košice", 48.72, 21.26),
  makeReport("24", "Dážď", "Prešov", "Prešov", 49.0, 21.24),
  makeReport("25", "Silný vietor", "Poprad", "Poprad", 49.06, 20.3),
  makeReport("26", "Silný vietor", "Banská Bystrica", "Banská Bystrica", 48.74, 19.14),
  makeReport("27", "Silný vietor", "Michalovce", "Michalovce", 48.75, 22.18),
  makeReport("28", "Silný vietor", "Nové Zámky", "Nové Zámky", 47.99, 18.16),
  makeReport("29", "Vysoké teploty", "Komárno", "Komárno", 47.76, 18.13),
  makeReport("30", "Vysoké teploty", "Hurbanovo", "Hurbanovo", 47.87, 18.19),
  makeReport("31", "Vysoké teploty", "Dunajská Streda", "Dunajská Streda", 47.99, 17.61),
  makeReport("32", "Prívalový dážď", "Banská Štiavnica", "Banská Štiavnica", 48.45, 18.91),
  makeReport("33", "Prívalový dážď", "Revúca", "Revúca", 48.68, 20.12),
  makeReport("34", "Prívalový dážď", "Krupina", "Krupina", 48.36, 19.06),
];

function DebugReportsExport() {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log("[debug] effect running, window?", typeof window);
    if (typeof window === "undefined") return;
    renderReportsImage(MOCK_REPORTS)
      .then((res) => {
        console.log("[debug] renderReportsImage resolved", res.dataUrl.length);
        setDataUrl(res.dataUrl);
      })
      .catch((e) => {
        console.error("[debug] renderReportsImage error", e);
        setError(e instanceof Error ? e.message : "Chyba");
      });
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground p-8">
      <h1 className="text-2xl font-bold mb-4">Test exportu hlásení — {MOCK_REPORTS.length} hlásení</h1>
      {error ? <p className="text-red-400">{error}</p> : null}
      {dataUrl ? (
        <img src={dataUrl} alt="Export hlásení" className="max-w-full border border-border rounded-lg" />
      ) : (
        <p>Generujem…</p>
      )}
    </div>
  );
}

export const Route = createFileRoute("/debug-reports-export")({
  component: DebugReportsExport,
});
