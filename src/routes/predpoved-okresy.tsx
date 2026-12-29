import { useEffect } from "react";
import { createFileRoute, redirect, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getProfile } from "@/lib/profiles.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePageView } from "@/components/ViewCounter";
import DistrictForecastView from "@/components/DistrictForecastView";
import { readPlace, rememberPlace } from "@/lib/last-place";
import { findDistrict } from "@/lib/district-lookup";
import { okresToSlug } from "@/lib/okres-slug";

export const Route = createFileRoute("/predpoved-okresy")({
  validateSearch: (search: Record<string, unknown>) => ({
    okres: typeof search["okres"] === "string" ? (search["okres"] as string) : undefined,
  }),
  // stará adresa ?okres=… → čistá /pocasie/okres (trvalé presmerovanie, aj pre Google)
  beforeLoad: async ({ search }) => {
    if (!search.okres) return;
    const { findDistrict } = await import("@/lib/district-lookup");
    const name = findDistrict("SK", search.okres)?.name;
    if (name) {
      throw redirect({
        to: "/pocasie/$okres",
        params: { okres: okresToSlug(name) },
        statusCode: 301,
      });
    }
  },
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/predpoved-okresy" },
      { title: "Predpoveď na 7 dní podľa okresov — modely | SWS" },
      {
        name: "description",
        content:
          "Vyber si svoj okres a porovnaj predpovedné modely: teplota vzduchu, zrážky, šanca na búrky a vietor na najbližších 7 dní – automatické výstupy modelov.",
      },
      { property: "og:title", content: "Predpoveď na 7 dní pre každý okres" },
      {
        property: "og:description",
        content:
          "Porovnanie modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE pre okresy SR.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/predpoved-okresy" }],
  }),
  component: DistrictForecastPage,
});

function DistrictForecastPage() {
  usePageView("page", "predpoved-okresy");
  const location = useLocation();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { isAuthed, loading: authLoading } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const { data: profile, isFetched: profileFetched } = useQuery({
    queryKey: ["profile-home-okres"],
    queryFn: () => fetchProfile(),
    enabled: isAuthed,
  });

  const okres = search.okres ?? null;
  const p = profile as
    { home_okres?: string | null; home_obec?: string | null; home_country?: string } | undefined;
  const homeOkres =
    p?.home_okres && (p.home_country ?? "SK") === "SK" && findDistrict("SK", p.home_okres)
      ? p.home_okres
      : null;
  const homeObec = homeOkres ? (p?.home_obec ?? null) : null;

  // poradie: miesto z profilu → posledné zvolené v tomto prehliadači; obec má prednosť pred okresom
  useEffect(() => {
    if (okres || authLoading || (isAuthed && !profileFetched)) return;
    const last = readPlace();
    const place = homeOkres
      ? { okres: homeOkres, obec: homeObec }
      : last && findDistrict("SK", last.okres)
        ? last
        : null;
    if (!place) return;
    const slug = okresToSlug(place.okres);
    // okresné mesto má úplnejšiu stránku okresu
    if (place.obec && place.obec !== place.okres)
      void navigate({
        to: "/pocasie/$okres/$obec",
        params: { okres: slug, obec: okresToSlug(place.obec) },
        replace: true,
      });
    else void navigate({ to: "/pocasie/$okres", params: { okres: slug }, replace: true });
  }, [homeOkres, homeObec, profileFetched, isAuthed, authLoading, okres, navigate]);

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
    <DistrictForecastView
      country="SK"
      okres={okres}
      onOkresChange={choose}
      onObecChange={chooseObec}
      homeOkres={homeOkres}
      shareUrl={`https://swsko.sk${location.pathname}`}
    />
  );
}
