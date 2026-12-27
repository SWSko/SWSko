/** Výsledok rozoslania redakčného upozornenia (aktualita, predpoveď, flash). */
export type PublishPushResult = {
  /** zariadenia, ktorým malo upozornenie prísť */
  devices: number;
  /** prijala push služba prehliadača */
  sent: number;
  /** čaká vo fronte, odíde do pár minút */
  queued: number;
};

/** Najdlhší nadpis, ktorý server prijme. */
export const PUSH_TITLE_MAX = 160;

const devicesText = (n: number) =>
  `${n} ${n === 1 ? "zariadenie" : n >= 2 && n <= 4 ? "zariadenia" : "zariadení"}`;

/** Text pre redaktora po zverejnení. */
export function describePushResult(r: PublishPushResult): { ok: boolean; text: string } {
  if (r.devices === 0)
    return { ok: false, text: "Upozornenie neodišlo: nikto ho práve nemá zapnuté." };
  if (r.sent + r.queued === 0)
    return {
      ok: false,
      text: `Upozornenie sa nepodarilo odoslať na žiadne z ${r.devices} zariadení.`,
    };
  const failed = r.devices - r.sent - r.queued;
  const parts = [`Upozornenie odoslané na ${devicesText(r.sent)}`];
  if (r.queued > 0) parts.push(`${devicesText(r.queued)} vo fronte (odíde do pár minút)`);
  if (failed > 0) parts.push(`neúspešné: ${failed}`);
  return { ok: true, text: `${parts.join(", ")}.` };
}
