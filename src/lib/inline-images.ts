export type ContentBlock =
  { type: "text"; text: string } | { type: "image"; url: string; alt: string };

const IMG_RE = /^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/;

/** Rozdelí text na odseky a obrázky vložené značkou ![popis](url) na samostatnom riadku. */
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
    const m = line.trim().match(IMG_RE);
    if (m) {
      flush();
      blocks.push({ type: "image", alt: m[1], url: m[2] });
    } else buf.push(line);
  }
  flush();
  return blocks;
}

/** Odstráni značky obrázkov (pre náhľady, popisy a zdieľanie). */
export function stripImageMarkers(content: string): string {
  return (content ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
