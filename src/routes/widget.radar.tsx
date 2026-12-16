import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";

const RadarWidget = lazyRetry(() => import("@/components/widget/RadarWidget"));

export const Route = createFileRoute("/widget/radar")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => {
    const out: { anim?: string; ui?: string; dark?: string } = {};
    if (search.anim !== undefined) out.anim = String(search.anim);
    if (search.ui !== undefined) out.ui = String(search.ui);
    if (search.dark !== undefined) out.dark = String(search.dark);
    return out;
  },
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
        <RadarWidget anim={anim === "1"} ui={ui !== "0"} dark={dark === "1"} />
      </Suspense>
    </ClientOnly>
  );
}
