/** Krátky úryvok predpovede SWS na úvod: časť „Situácia“, inak prvé vety textu. */
export function forecastExcerpt(content: string, max = 180): string {
  const text = content
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const situation = text.match(/Situácia:\s*(.+?)(?=\s*\p{Extended_Pictographic}|$)/u)?.[1]?.trim();
  // bez časti „Situácia“ vynecháme úvodný riadok s dátumom a emotikony
  const base =
    situation ||
    text
      .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  if (base.length <= max) return base;
  const cut = base.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 30)).replace(/[\s,;–-]+$/, "")}…`;
}
