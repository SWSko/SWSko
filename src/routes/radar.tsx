import { useT } from "@/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { lazyRetry } from "@/lib/lazy-retry";
import { Radar as RadarIcon } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";
import RadarScale from "@/components/RadarScale";
import { useRadarSource } from "@/lib/site-settings";

/** Záložné zobrazenie (RainViewer) – zapína sa iba v administrácii. */
const RadarMap = lazyRetry(() => import("@/components/RadarMap"));
const RadarStaticMap = lazyRetry(() => import("@/components/RadarStaticMap"));

export const Route = createFileRoute("/radar")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/radar" },
      { title: "Radar zrážok — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Živý radar zrážok a animácia pohybu búrok nad Slovenskom. Dáta SHMÚ.",
      },
      { property: "og:title", content: "Radar zrážok — SWS" },
      {
        property: "og:description",
        content: "Živý radar zrážok nad Slovenskom.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/radar" }],
  }),
  component: RadarPage,
});

function RadarPage() {
  const t = useT();
  usePageView("page", "radar");
  const { source } = useRadarSource();
  return (
    <MapPageLayout
      title={t("map.page.radar.title")}
      description={
        <>
          {t("map.page.radar.intro")}{" "}
          <a
            href="https://opendata.shmu.sk/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            SHMÚ
          </a>
        </>
      }
      icon={RadarIcon}
      tone="radar"
      after={<RadarScale className="mt-4" />}
      details={
        <>
          <p>{t("map.page.radar.note")}</p>
          <p>
            <a href="/mapa" className="text-primary hover:underline">
              Mapa vrstiev
            </a>{" "}
            — radar spolu s bleskami, hláseniami a vetrom na jednej mape, s odhadom posunu zrážok do
            +60 minút.
          </p>
          <p>
            <a href="/widget/radar" className="text-primary hover:underline">
              {t("map.page.radar.widgetLink")}
            </a>{" "}
            — radar bez menu, vhodný na telefón či tablet v aute alebo na vloženie do iného webu.
            Voliteľne <code>?anim=1</code> (animácia), <code>?ui=0</code> (čistý obraz),{" "}
            <code>?dark=1</code> (tmavý podklad).
          </p>
        </>
      }
    >
      {source === "rainviewer" ? <RadarMap /> : <RadarStaticMap />}
    </MapPageLayout>
  );
}
