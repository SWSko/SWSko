import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";

const RadarWidget = lazyRetry(() => import("@/components/widget/RadarWidget"));

export const Route = createFileRoute("/widget/radar")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    anim: String(search.anim ?? "") === "1",
    ui: String(search.ui ?? "1") !== "0",
    dark: String(search.dark ?? "") === "1",
  }),
  head: () => ({
    meta: [
      { title: "Radarový widget — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Celoobrazovkový radar zrážok SHMÚ bez menu — vhodný do auta či na vloženie.",
      },
      { property: "og:title", content: "Radarový widget — SWS" },
      { property: "og:description", content: "Celoobrazovkový radar zrážok SHMÚ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RadarWidgetPage,
});

function Fallback() {
  return (
    <div className="flex h-[100dvh] w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function RadarWidgetPage() {
  const { anim, ui, dark } = Route.useSearch();
  return (
    <ClientOnly fallback={<Fallback />}>
      <Suspense fallback={<Fallback />}>
        <RadarWidget anim={anim} ui={ui} dark={dark} />
      </Suspense>
    </ClientOnly>
  );
}