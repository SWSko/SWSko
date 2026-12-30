import { parseContent } from "@/lib/inline-images";

export function RichContent({
  content,
  paragraphClassName = "mb-4 text-muted-foreground",
  preWrap = false,
}: {
  content: string;
  paragraphClassName?: string;
  preWrap?: boolean;
}) {
  return (
    <>
      {parseContent(content).map((b, i) =>
        b.type !== "text" ? (
          <figure key={i} className="my-6">
            {b.type === "video" ? (
              // #t ukáže prvý záber aj na iPhone, kde by inak bolo prázdne okno
              <video
                src={`${b.url}#t=0.1`}
                aria-label={b.alt || "Video"}
                controls
                playsInline
                preload="metadata"
                className="mx-auto max-h-[80dvh] w-full rounded-xl border border-border bg-black"
              />
            ) : (
              <img
                src={b.url}
                alt={b.alt || ""}
                loading="lazy"
                className="w-full rounded-xl border border-border"
              />
            )}
            {b.alt && (
              <figcaption className="mt-2 text-center text-sm text-muted-foreground">
                {b.alt}
              </figcaption>
            )}
          </figure>
        ) : (
          <p key={i} className={`${paragraphClassName}${preWrap ? " whitespace-pre-wrap" : ""}`}>
            {b.text}
          </p>
        ),
      )}
    </>
  );
}
