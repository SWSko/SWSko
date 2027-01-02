import { useMemo } from "react";
import { SocialDownloads } from "@/components/SocialDownloads";
import { slugify } from "@/lib/supabase-helpers";
import type { ShareStory } from "@/lib/weather-story-share";

/** Obrázky a videá na sociálne siete. */
export function StoryDownloads({ story }: { story: ShareStory }) {
  const { title, lead, data } = story;
  const source = useMemo((): ShareStory => ({ title, lead, data }), [title, lead, data]);
  return (
    <section className="mt-6 rounded-xl border border-border/60 bg-card/50 p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-semibold">Na Facebook a Instagram</h2>
      <SocialDownloads
        title={title}
        file={`sws-${slugify(title) || "pribeh"}`}
        source={source}
        image={async (format) =>
          (await import("@/lib/weather-story-share")).renderStoryImage(source, format)
        }
        video={async (format, signal, onProgress) =>
          (await import("@/lib/weather-story-share")).renderStoryVideo(
            source,
            format,
            signal,
            onProgress,
          )
        }
      />
    </section>
  );
}
