import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Share2Icon } from "lucide-react";
import { toast } from "sonner";
import { StoryHeader } from "@/components/story/StoryHeader";
import { StoryPlayer } from "@/components/story/StoryPlayer";
import { Button } from "@/components/ui/button";
import { usePageView } from "@/components/ViewCounter";
import { getStory } from "@/lib/weather-stories.functions";
import { storyPeriod } from "@/lib/weather-story";

export const Route = createFileRoute("/pribehy/$slug")({
  loader: async ({ params }) => {
    if (!/^[a-z0-9-]{1,120}$/.test(params.slug)) throw notFound();
    const story = await getStory({ data: { slug: params.slug } });
    if (!story) throw notFound();
    return story;
  },
  staleTime: 5 * 60_000,
  head: ({ loaderData: s }) => {
    if (!s) return {};
    const title = `${s.title}, ${storyPeriod({ from: s.from_at, to: s.to_at })}`;
    const url = `https://swsko.sk/pribehy/${s.slug}`;
    return {
      meta: [
        { title: `${title} — SWS` },
        { name: "description", content: s.lead },
        { property: "og:title", content: title },
        { property: "og:description", content: s.lead },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
        ...(s.image_url
          ? [
              { property: "og:image", content: s.image_url },
              { name: "twitter:image", content: s.image_url },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: StoryPage,
});

async function share(title: string) {
  const url = window.location.href;
  try {
    if (navigator.share) return await navigator.share({ title, url });
    await navigator.clipboard.writeText(url);
    toast.success("Odkaz je skopírovaný.");
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    toast.error("Odkaz sa nepodarilo zdieľať. Skopíruj ho z adresného riadka.");
  }
}

function StoryPage() {
  const s = Route.useLoaderData();
  usePageView("page", `pribehy/${s.slug}`);
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-4 sm:px-6 sm:py-14">
      <Link
        to="/pribehy"
        className="mb-1 inline-flex sm:mb-3 min-h-10 items-center gap-1.5 text-sm text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Príbehy počasia
      </Link>
      <StoryHeader title={s.title} lead={s.lead} data={s.data} />
      <StoryPlayer data={s.data} />
      <Button className="mt-8" onClick={() => void share(s.title)}>
        <Share2Icon className="mr-2 h-4 w-4" aria-hidden /> Zdieľať príbeh
      </Button>
      <p className="mt-6 text-xs text-muted-foreground">
        Zdroj: SHMÚ, automatické meteostanice{s.data.radar ? " a radar" : ""}
        {s.data.kind === "storm" ? "; blesky Blitzortung.org" : ""}.
        {s.data.kind === "rain" || s.data.kind === "temp"
          ? " Farba okresu je odhad z okolitých staníc."
          : ""}
        {s.data.kind === "wind"
          ? " Okres bez vlastnej stanice mimo hôr má farbu odhadnutú z okolitých staníc."
          : ""}
      </p>
    </div>
  );
}
