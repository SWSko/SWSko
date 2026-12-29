import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getProfile } from "@/lib/profiles.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePageView } from "@/components/ViewCounter";
import DistrictForecastView from "@/components/DistrictForecastView";
import OkresCompare from "@/components/OkresCompare";
import { findDistrict } from "@/lib/district-lookup";
import { okresToSlug, slugToOkres } from "@/lib/okres-slug";
import { rememberPlace } from "@/lib/last-place";

/**
 * Predpoveď pre jeden okres na čistej adrese, napr. /pocasie/zvolen.
 * Každý okres má vlastný názov, popis a canonical, aby ho Google indexoval samostatne.
 */
export const Route = createFileRoute("/pocasie_/$okres")({
  beforeLoad: ({ params }) => {
    if (!slugToOkres(params.okres)) throw notFound();
  },
  head: ({ params }) => {
    const name = slugToOkres(params.okres) ?? params.okres;
    const url = `https://swsko.sk/pocasie/${okresToSlug(name)}`;
    const description = `Predpoveď počasia pre okres ${name} na 7 dní: teplota vzduchu, zrážky a sneh, šanca na búrky a vietor podľa modelov ALADIN, ICON, ECMWF, GFS a ďalších.`;
    return {
      meta: [
        { title: `Počasie ${name} – predpoveď na 7 dní | SWS` },
        { name: "description", content: description },
        { property: "og:url", content: url },
        { property: "og:title", content: `Počasie ${name} – predpoveď na 7 dní` },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: OkresWeatherPage,
});

function OkresWeatherPage() {
  const { okres: slug } = Route.useParams();
  const okres = slugToOkres(slug) ?? null;
  usePageView("page", "predpoved-okresy");
  const navigate = useNavigate();
  const { isAuthed } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const { data: profile } = useQuery({
    queryKey: ["profile-home-okres"],
    queryFn: () => fetchProfile(),
    enabled: isAuthed,
  });
  const p = profile as { home_okres?: string | null; home_country?: string } | undefined;
  const homeOkres =
    p?.home_okres && (p.home_country ?? "SK") === "SK" && findDistrict("SK", p.home_okres)
      ? p.home_okres
      : null;

  const choose = (name: string) => {
    rememberPlace(name);
    void navigate({ to: "/pocasie/$okres", params: { okres: okresToSlug(name) } });
  };

  const chooseObec = (obec: string, name: string) => {
    rememberPlace(name, obec);
    void navigate({
      to: "/pocasie/$okres/$obec",
      params: { okres: okresToSlug(name), obec: okresToSlug(obec) },
    });
  };

  return (
    <>
      <DistrictForecastView
        country="SK"
        okres={okres}
        onOkresChange={choose}
        onObecChange={chooseObec}
        homeOkres={homeOkres}
        shareUrl={`https://swsko.sk/pocasie/${slug}`}
      />
      {okres ? <OkresCompare okres={okres} /> : null}
    </>
  );
}
