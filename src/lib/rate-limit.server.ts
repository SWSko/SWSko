import type { SupabaseClient } from "@supabase/supabase-js";

const TOO_MANY = "Posielaš priveľa naraz. Skús to prosím o pár minút.";

/** Odtlačok návštevníka: samotná IP adresa sa nikam neukladá a odtlačok sa každý deň mení. */
async function visitorKey(request: Request | undefined): Promise<string> {
  const ip = (
    request?.headers.get("cf-connecting-ip") ??
    request?.headers.get("x-forwarded-for") ??
    "?"
  )
    .split(",")[0]!
    .trim();
  const day = new Date().toISOString().slice(0, 10);
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${day}|${ip}|${secret}`),
  );
  return Array.from(new Uint8Array(hash).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
}

type Limit = { key: string; max: number; seconds: number };

/** Koľko toho prejde: na jedného odosielateľa a spolu od všetkých neprihlásených. */
export function limitsFor(
  action: "report" | "photo",
  who: { userId: string } | { visitor: string },
): Limit[] {
  if ("userId" in who) return [{ key: `${action}:user:${who.userId}`, max: 30, seconds: 600 }];
  return [
    // mobilní operátori dávajú jednu adresu viacerým ľuďom, preto nie je prísnejší
    { key: `${action}:ip:${who.visitor}`, max: 15, seconds: 600 },
    { key: `${action}:anon`, max: action === "report" ? 600 : 300, seconds: 3600 },
  ];
}

/** Vyhodí chybu, ak odosielateľ prekročil limit. Bez tabuľky (migrácia 0028) neblokuje. */
export async function enforceRateLimit(
  admin: unknown,
  action: "report" | "photo",
  request: Request | undefined,
  userId?: string | null,
): Promise<void> {
  const who = userId ? { userId } : { visitor: await visitorKey(request) };
  for (const l of limitsFor(action, who)) {
    const { data, error } = await (admin as SupabaseClient).rpc("take_rate_limit", {
      _key: l.key,
      _max: l.max,
      _seconds: l.seconds,
    });
    if (error) {
      console.error("rate limit", error.message);
      return;
    }
    if (data === false) throw new Error(TOO_MANY);
  }
}
