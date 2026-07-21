import { createFileRoute } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { SectionPlaceholder } from "@/components/SectionPlaceholder";

export const Route = createFileRoute("/profil")({
  head: () => ({
    meta: [
      { title: "Profil — Severe Weather Slovakia" },
      { name: "description", content: "Prihlásenie, registrácia a nastavenia používateľského účtu SWS." },
      { property: "og:title", content: "Profil — SWS" },
      { property: "og:description", content: "Prihlásenie a nastavenia účtu." },
      { property: "og:url", content: "/profil" },
    ],
    links: [{ rel: "canonical", href: "/profil" }],
  }),
  component: () => (
    <SectionPlaceholder icon={UserRound} title="Profil" desc="Prihlásenie, registrácia a používateľské profily budú implementované v Kroku 4." />
  ),
});