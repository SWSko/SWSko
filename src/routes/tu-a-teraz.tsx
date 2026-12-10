import { createFileRoute } from "@tanstack/react-router";
import HereNow from "@/components/HereNow";
import HomeMyWeather from "@/components/HomeMyWeather";

export const Route = createFileRoute("/tu-a-teraz")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/tu-a-teraz" },
      { title: "Tu a teraz — počasie pri tebe | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Aktuálne počasie, hlásenia a upozornenia v okolí tvojej polohy a v tvojom domovskom okrese.",
      },
      { property: "og:title", content: "Tu a teraz — počasie pri tebe" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/tu-a-teraz" }],
  }),
  component: TuATerazPage,
});

/** Samostatná stránka „Tu a teraz“ – na mobile ju otvára spodná lišta. */
function TuATerazPage() {
  return (
    <div className="pb-6">
      <HereNow autoRun extra={<HomeMyWeather embedded />} />
    </div>
  );
}
