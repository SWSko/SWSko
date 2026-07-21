import { createFileRoute } from "@tanstack/react-router";
import { Newspaper } from "lucide-react";
import { SectionPlaceholder } from "@/components/SectionPlaceholder";

export const Route = createFileRoute("/aktuality")({
  head: () => ({
    meta: [
      { title: "Aktuality — Severe Weather Slovakia" },
      { name: "description", content: "Novinky, analýzy a situačné správy o počasí na Slovensku." },
      { property: "og:title", content: "Aktuality — SWS" },
      { property: "og:description", content: "Novinky a analýzy o počasí." },
      { property: "og:url", content: "/aktuality" },
    ],
    links: [{ rel: "canonical", href: "/aktuality" }],
  }),
  component: () => (
    <SectionPlaceholder icon={Newspaper} title="Aktuality" desc="Zoznam a detail článkov bude implementovaný v Kroku 2 — po migrácii dát z pôvodnej DB." />
  ),
});