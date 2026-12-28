/** Kontroly hlásenia na serveri: adresa fotky a zobrazené meno. */

const PHOTO_PATH = /^\/api\/public\/(report|snow)-photo\/[0-9a-f-]{36}\.jpg$/;

/** K hláseniu patrí len fotka nahratá cez náš web; cudzia adresa sa zahodí. */
export function ownPhotoUrl(url: string | null | undefined, origin: string): string | null {
  if (!url) return null;
  try {
    const { pathname } = new URL(url);
    return PHOTO_PATH.test(pathname) ? `${origin}${pathname}` : null;
  } catch {
    return null;
  }
}

/** Mená, pod ktorými vystupuje web; bežný účet ich nesmie použiť. */
const RESERVED = /^(sws|swsko|severeweatherslovakia|admin|administrator|moderator|shmu)$/;

export function isReservedName(name: string): boolean {
  return RESERVED.test(
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ""),
  );
}

/** Meno pri hlásení: tím môže podpísať ľubovoľne, ostatní vždy menom z profilu. */
export function reportAuthorName(
  staff: boolean,
  submitted: string | null | undefined,
  profile: { display_name?: string | null; username?: string | null } | null,
): string | null {
  const own = profile?.display_name?.trim() || profile?.username?.trim() || null;
  if (staff) return submitted?.trim() || own;
  return own && !isReservedName(own) ? own : null;
}
