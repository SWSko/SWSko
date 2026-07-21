import { createFileRoute } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { SectionPlaceholder } from "@/components/SectionPlaceholder";

export const Route = createFileRoute("/encyklopedia")({
  head: () => ({
    meta: [
      { title: "SWSkopédia — encyklopédia počasia" },
      { name: "description", content: "Encyklopédia javov počasia, búrok a odbornej meteorologickej terminológie." },
      { property: "og:title", content: "SWSkopédia" },
      { property: "og:description", content: "Encyklopédia javov počasia a meteorologických pojmov." },
      { property: "og:url", content: "/encyklopedia" },
    ],
    links: [{ rel: "canonical", href: "/encyklopedia" }],
  }),
  component: () => (
    <SectionPlaceholder icon={BookOpen} title="SWSkopédia" desc="Encyklopédia bude presunutá z pôvodnej DB v Kroku 2, s kategóriami a vyhľadávaním." />
  ),
});