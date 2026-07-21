import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/vystrahy")({
  head: () => ({
    meta: [
      { title: "Výstrahy — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Aktívne výstrahy a komunitné hlásenia o nebezpečnom počasí na Slovensku.",
      },
      { property: "og:title", content: "Výstrahy — SWS" },
      {
        property: "og:description",
        content: "Aktívne výstrahy a hlásenia o počasí na Slovensku.",
      },
      { property: "og:url", content: "/vystrahy" },
    ],
    links: [{ rel: "canonical", href: "/vystrahy" }],
  }),
  component: VystrahyPage,
});

function VystrahyPage() {
  return <SectionPlaceholder icon={AlertTriangle} title="Výstrahy" desc="Táto sekcia bude obsahovať mapu aktívnych výstrah a komunitných hlásení. Pripravujeme v ďalšom kroku." />;
}

import { SectionPlaceholder } from "@/components/SectionPlaceholder";