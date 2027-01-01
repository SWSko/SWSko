import { createFileRoute } from "@tanstack/react-router";
import { StoryStudio } from "@/components/story/StoryStudio";

export const Route = createFileRoute("/_authenticated/admin/pribeh")({
  component: StoryStudio,
  head: () => ({
    meta: [
      { title: "Príbeh počasia | Administrácia" },
      { name: "description", content: "Príprava príbehu z meraní pre web, Facebook a Instagram." },
      { name: "robots", content: "noindex" },
    ],
  }),
});
