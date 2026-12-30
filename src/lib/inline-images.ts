export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; url: string; alt: string }
  | { type: "video"; url: string; alt: string };

const MEDIA_RE = /^!(video)?\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/;

/** Rozdelí text na odseky, obrázky ![popis](url) a videá !video[popis](url) na samostatnom riadku. */
export function parseContent(content: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  let buf: string[] = [];
  const flush = () => {
    const joined = buf.join("\n");
    for (const p of joined.split(/\n\s*\n/))
      if (p.trim()) blocks.push({ type: "text", text: p.trim() });
    buf = [];
  };
  for (const line of (content ?? "").split("\n")) {
    const m = line.trim().match(MEDIA_RE);
    if (m) {
      flush();
      blocks.push({ type: m[1] ? "video" : "image", alt: m[2], url: m[3] });
    } else buf.push(line);
  }
  flush();
  return blocks;
}

/** Odstráni značky obrázkov a videí (pre náhľady, popisy a zdieľanie). */
export function stripImageMarkers(content: string): string {
  return (content ?? "")
    .replace(/!(?:video)?\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
