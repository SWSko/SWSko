import { useEffect } from "react";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getProfile } from "@/lib/profiles.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePageView } from "@/components/ViewCounter";
import DistrictForecastView from "@/components/DistrictForecastView";
import { findDistrict } from "@/lib/district-lookup";

/** Posledný zvolený okres (aj pre neprihlásených) – pri ďalšej návšteve je predvyplnený. */
const LAST_OKRES = "sws-forecast-okres";
const readLast = () => {
  try {
    return localStorage.getItem(LAST_OKRES);
  } catch {
    return null;
  }
};

export const Route = createFileRoute("/predpoved-okresy")({
  validateSearch: (search: Record<string, unknown>) => ({
    okres: typeof search["okres"] === "string" ? (search["okres"] as string) : undefined,
  }),
  head: ({ match }) => {
    // Každý okres má vlastný názov, popis a canonical, aby ho Google indexoval samostatne.
    const name = match.search.okres ? findDistrict("SK", match.search.okres)?.name : undefined;
    const url = name
      ? `https://swsko.sk/predpoved-okresy?okres=${encodeURIComponent(name)}`
      : "https://swsko.sk/predpoved-okresy";
    const title = name
      ? `Počasie ${name} – predpoveď na 7 dní | SWS`
      : "Predpoveď na 7 dní podľa okresov — modely | SWS";
    const description = name
      ? `Predpoveď počasia pre okres ${name} na 7 dní: teplota vzduchu, zrážky a sneh, šanca na búrky a vietor podľa modelov ALADIN, ICON, ECMWF, GFS a ďalších.`
      : "Vyber si svoj okres a porovnaj predpovedné modely: teplota vzduchu, zrážky, šanca na búrky a vietor na najbližších 7 dní – automatické výstupy modelov.";
    return {
      meta: [
        { property: "og:url", content: url },
        { title },
        { name: "description", content: description },
        {
          property: "og:title",
          content: name
            ? `Počasie ${name} – predpoveď na 7 dní`
            : "Predpoveď na 7 dní pre každý okres",
        },
        {
          property: "og:description",
          content: name
            ? description
            : "Porovnanie modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE pre okresy SR.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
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
  const p = profile as { home_okres?: string | null; home_country?: string } | undefined;
  const homeOkres =
    p?.home_okres && (p.home_country ?? "SK") === "SK" && findDistrict("SK", p.home_okres)
      ? p.home_okres
      : null;

  // poradie: okres v odkaze → okres z profilu → posledný zvolený v tomto prehliadači
  useEffect(() => {
    if (okres || authLoading || (isAuthed && !profileFetched)) return;
    const home = (profile as { home_okres?: string | null } | undefined)?.home_okres;
    const last = readLast();
    const pick = home || (last && findDistrict("SK", last) ? last : null);
    if (pick) void navigate({ search: { okres: pick }, replace: true });
  }, [profile, profileFetched, isAuthed, authLoading, okres, navigate]);

  const choose = (name: string) => {
    try {
      localStorage.setItem(LAST_OKRES, name);
    } catch {
      /* súkromný režim */
    }
    void navigate({ search: { okres: name }, replace: true });
  };

  return (
    <DistrictForecastView
      country="SK"
      okres={okres}
      onOkresChange={choose}
      homeOkres={homeOkres}
      shareUrl={`https://swsko.sk${location.pathname}`}
    />
  );
}
