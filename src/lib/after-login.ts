import type { User } from "@supabase/supabase-js";

const DONE_KEY = "sws-welcome-done";
const NEW_ACCOUNT_MS = 14 * 24 * 3600_000;

/** Uvítanie už prebehlo (aj keď si človek okres nevybral). */
export function markWelcomeDone(): void {
  try {
    localStorage.setItem(DONE_KEY, "1");
  } catch {
    // bez úložiska sa uvítanie nanajvýš ukáže ešte raz
  }
}

function welcomeDone(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Nový účet bez okresu patrí na uvítanie, ostatní do profilu. */
export function needsWelcome(
  createdAt: string,
  homeOkres: string | null | undefined,
  now: number,
): boolean {
  return !homeOkres && now - Date.parse(createdAt) < NEW_ACCOUNT_MS;
}

/** Kam po prihlásení. Keď sa profil nedá načítať, ide sa do profilu, tam sa chyba ukáže. */
export async function afterLoginPath(
  user: User,
  loadProfile: () => Promise<{ home_okres?: string | null }>,
): Promise<"/vitaj" | "/profil"> {
  if (welcomeDone() || !needsWelcome(user.created_at, null, Date.now())) return "/profil";
  try {
    const profile = await loadProfile();
    return needsWelcome(user.created_at, profile.home_okres, Date.now()) ? "/vitaj" : "/profil";
  } catch {
    return "/profil";
  }
}
