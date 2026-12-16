import type { KidsTopic } from "@/lib/kids-content";
import { KIDS_IMAGES } from "@/lib/kids-images";
import { cn } from "@/lib/utils";

/** Obrázok témy; nové témy bez fotky dostanú farebnú ilustráciu s emoji. */
export default function TopicArt({
  topic,
  className,
  eager = false,
  emojiSize = "text-7xl",
}: {
  topic: KidsTopic;
  className?: string;
  eager?: boolean;
  emojiSize?: string;
}) {
  const src = KIDS_IMAGES[topic.slug];
  if (src) {
    return (
      <img
        src={src}
        alt={`Ilustrácia: ${topic.title}`}
        loading={eager ? "eager" : "lazy"}
        width={1024}
        height={576}
        className={cn("w-full object-cover", className)}
      />
    );
  }
  const c = topic.color ?? "#2f80ed";
  return (
    <div
      role="img"
      aria-label={`Ilustrácia: ${topic.title}`}
      className={cn("flex w-full items-center justify-center overflow-hidden", className)}
      style={{
        background: `radial-gradient(circle at 30% 20%, ${c}55, transparent 55%), linear-gradient(135deg, ${c}33, ${c}99)`,
      }}
    >
      <span className={cn("drop-shadow-lg", emojiSize)} aria-hidden>
        {topic.emoji}
      </span>
    </div>
  );
}
