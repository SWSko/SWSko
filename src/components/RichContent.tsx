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
        b.type === "image" ? (
          <figure key={i} className="my-6">
            <img
              src={b.url}
              alt={b.alt || ""}
              loading="lazy"
              className="w-full rounded-xl border border-border"
            />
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
