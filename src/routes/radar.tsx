import { createFileRoute } from "@tanstack/react-router";
import { Radar } from "lucide-react";
import { SectionPlaceholder } from "@/components/SectionPlaceholder";

export const Route = createFileRoute("/radar")({
  head: () => ({
    meta: [
      { title: "Radar zrážok — Severe Weather Slovakia" },
      { name: "description", content: "Radarový obraz zrážok a pohyb búrok nad Slovenskom v reálnom čase." },
      { property: "og:title", content: "Radar — SWS" },
      { property: "og:description", content: "Radarový obraz zrážok nad Slovenskom." },
      { property: "og:url", content: "/radar" },
    ],
    links: [{ rel: "canonical", href: "/radar" }],
  }),
  component: () => (
    <SectionPlaceholder icon={Radar} title="Radar zrážok" desc="Živý radar a animácia pohybu búrok bude pridaná v Kroku 5." />
  ),
});