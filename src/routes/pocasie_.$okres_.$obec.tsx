import { createFileRoute, notFound, redirect, useNavigate } from "@tanstack/react-router";
import { usePageView } from "@/components/ViewCounter";
import ObecForecastView from "@/components/ObecForecastView";
import { rememberPlace } from "@/lib/last-place";
import { getObecName } from "@/lib/obec-name.functions";
import { okresToSlug, slugToOkres } from "@/lib/okres-slug";

/** Predpoveď ICON-EU a ALADIN priamo pre obec, napr. /pocasie/zilina/terchova. */
export const Route = createFileRoute("/pocasie_/$okres_/$obec")({
  loader: async ({ params }) => {
    const okres = slugToOkres(params.okres);
    if (!okres) throw notFound();
    // zoznam obcí kedysi obsahoval aj „Dekanát Bytča“ a pod.; uložené miesta vedú na skutočnú obec
    if (params.obec.startsWith("dekanat-"))
      throw redirect({
        to: "/pocasie/$okres/$obec",
        params: { okres: params.okres, obec: params.obec.slice("dekanat-".length) },
        replace: true,
      });
    const { name, loaded } = await getObecName({ data: { okres, obec: params.obec } });
    if (!name && loaded) throw notFound();
    if (!name) throw new Error("Zoznam obcí sa nepodarilo načítať.");
    return { okres, obec: name };
  },
  staleTime: Infinity,
  head: ({ loaderData, params }) => {
    if (!loaderData)
      return { meta: [{ title: "Obec nenájdená" }, { name: "robots", content: "noindex" }] };
    const { okres, obec } = loaderData;
    const url = `https://swsko.sk/pocasie/${params.okres}/${params.obec}`;
    const description = `Predpoveď počasia pre obec ${obec} (okres ${okres}) hodinu po hodine: teplota, zrážky, sneh a nárazy vetra z modelov ICON-EU a ALADIN.`;
    return {
      meta: [
        { title: `Počasie ${obec} – predpoveď pre obec | SWS` },
        { name: "description", content: description },
        // tisíce podobných stránok zatiaľ vyhľadávačom neponúkame
        { name: "robots", content: "noindex, follow" },
        { property: "og:url", content: url },
        { property: "og:title", content: `Počasie ${obec} – predpoveď pre obec` },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ObecPage,
});

function ObecPage() {
  const { okres, obec } = Route.useLoaderData();
  usePageView("page", "predpoved-okresy");
  const navigate = useNavigate();
  return (
    <ObecForecastView
      key={`${okres}|${obec}`}
      okres={okres}
      obec={obec}
      onOkres={(o) => {
        rememberPlace(o);
        void navigate({ to: "/pocasie/$okres", params: { okres: okresToSlug(o) } });
      }}
      onObec={(n, o) => {
        rememberPlace(o, n);
        void navigate({
          to: "/pocasie/$okres/$obec",
          params: { okres: okresToSlug(o), obec: okresToSlug(n) },
        });
      }}
    />
  );
}
