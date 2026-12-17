/** Platnosť hlásení na mape a ich predlžovanie (klientsky bezpečný modul). */

/** Základná platnosť hlásenia od vytvorenia. */
export const REPORT_TTL_MS = 45 * 60 * 1000;

/** O koľko sa hlásenie predĺži pri potvrdení (od chvíle potvrdenia). */
export const REPORT_EXTEND_MS = 45 * 60 * 1000;

/** Javy, ktoré sa dajú predĺžiť, a najdlhšia celková platnosť od vytvorenia. */
export const EXTENDABLE_JAV: Record<string, number> = {
  Hmla: 12 * 60 * 60 * 1000,
  Poľadovica: 6 * 60 * 60 * 1000,
};

export const isExtendable = (typ: string): boolean => typ in EXTENDABLE_JAV;

type Validity = { created_at: string; valid_until?: string | null };

/** Kedy hlásenie prestane platiť (ms). */
export function reportExpiresAt(r: Validity): number {
  const base = new Date(r.created_at).getTime() + REPORT_TTL_MS;
  const ext = r.valid_until ? new Date(r.valid_until).getTime() : 0;
  return Math.max(base, Number.isFinite(ext) ? ext : 0);
}

/** Platí hlásenie v danom čase? */
export function reportActiveAt(r: Validity, at: number): boolean {
  return new Date(r.created_at).getTime() <= at && reportExpiresAt(r) >= at;
}

/**
 * Nová hranica platnosti po potvrdení: teraz + 45 min, nikdy nie kratšia ako doterajšia
 * a nikdy za strop daného javu. Vráti null, ak sa predĺžiť nedá.
 */
export function extendedUntil(r: Validity & { typ_javu: string }, now: number): number | null {
  const cap = EXTENDABLE_JAV[r.typ_javu];
  if (!cap) return null;
  const created = new Date(r.created_at).getTime();
  const current = reportExpiresAt(r);
  if (current < now) return null; // už neplatí
  const next = Math.min(now + REPORT_EXTEND_MS, created + cap);
  return next > current ? next : null;
}

/** PostgREST filter `.or(...)` pre hlásenia platné práve teraz. */
export function activeReportsFilter(now: number): string {
  const cutoff = new Date(now - REPORT_TTL_MS).toISOString();
  return `created_at.gte.${cutoff},valid_until.gte.${new Date(now).toISOString()}`;
}
