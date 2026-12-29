type Node = { id: string; parent_id: string | null };

/** Koľko odpovedí (aj odpovedí na odpovede) zmizne spolu s príspevkom. */
export function replyCount(posts: Node[], id: string): number {
  let count = 0;
  const seen = new Set([id]);
  let level = [id];
  while (level.length) {
    const next = posts.filter((p) => p.parent_id && level.includes(p.parent_id) && !seen.has(p.id));
    for (const p of next) seen.add(p.id);
    count += next.length;
    level = next.map((p) => p.id);
  }
  return count;
}
