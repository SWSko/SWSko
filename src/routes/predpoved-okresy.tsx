import { useEffect } from "react";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getProfile } from "@/lib/profiles.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePageView } from "@/components/ViewCounter";
import DistrictForecastView from "@/components/DistrictForecastView";

export const Route = createFileRoute("/predpoved-okresy")({
  validateSearch: (search: Record<string, unknown>) => ({
    okres: typeof search["okres"] === "string" ? (search["okres"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/predpoved-okresy" },
      { title: "Predpoveď na 7 dní podľa okresov — modely | SWS" },
      {
        name: "description",
        content:
          "Klikni na svoj okres a porovnaj predpovedné modely: teplota vzduchu, zrážky, šanca na búrky a vietor na najbližších 7 dní – automatické výstupy modelov.",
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
  const { isAuthed } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const { data: profile } = useQuery({
    queryKey: ["profile-home-okres"],
    queryFn: () => fetchProfile(),
    enabled: isAuthed,
  });

  const okres = search.okres ?? null;

  useEffect(() => {
    const home = (profile as { home_okres?: string | null } | undefined)?.home_okres;
    if (!okres && home) {
      void navigate({ search: { okres: home }, replace: true });
    }
  }, [profile, okres, navigate]);

  return (
    <DistrictForecastView
      country="SK"
      okres={okres}
      onOkresChange={(name) => void navigate({ search: { okres: name }, replace: true })}
      shareUrl={`https://swsko.sk${location.pathname}`}
    />
  );
}
