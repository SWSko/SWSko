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

export type LimitedAction = "report" | "photo" | "bug" | "post" | "topic" | "vote";

/** Najviac na prihláseného používateľa. */
const PER_USER: Record<LimitedAction, Omit<Limit, "key">> = {
  report: { max: 30, seconds: 600 },
  photo: { max: 30, seconds: 600 },
  bug: { max: 5, seconds: 3600 },
  post: { max: 10, seconds: 600 },
  topic: { max: 3, seconds: 3600 },
  vote: { max: 60, seconds: 600 },
};
/** Najviac na jednu adresu neprihláseného a spolu od všetkých neprihlásených za hodinu. */
const PER_VISITOR: Record<LimitedAction, Omit<Limit, "key"> & { total: number }> = {
  // mobilní operátori dávajú jednu adresu viacerým ľuďom, preto nie je prísnejší
  report: { max: 15, seconds: 600, total: 600 },
  photo: { max: 15, seconds: 600, total: 300 },
  bug: { max: 5, seconds: 3600, total: 100 },
  post: { max: 0, seconds: 600, total: 0 },
  topic: { max: 0, seconds: 600, total: 0 },
  vote: { max: 60, seconds: 600, total: 3000 },
};

/** Koľko toho prejde: na jedného odosielateľa a spolu od všetkých neprihlásených. */
export function limitsFor(
  action: LimitedAction,
  who: { userId: string } | { visitor: string },
): Limit[] {
  if ("userId" in who) return [{ key: `${action}:user:${who.userId}`, ...PER_USER[action] }];
  const { max, seconds, total } = PER_VISITOR[action];
  return [
    { key: `${action}:ip:${who.visitor}`, max, seconds },
    { key: `${action}:anon`, max: total, seconds: 3600 },
  ];
}

/** Vyhodí chybu, ak odosielateľ prekročil limit. Bez tabuľky (migrácia 0028) neblokuje. */
export async function enforceRateLimit(
  admin: unknown,
  action: LimitedAction,
  request: Request | undefined,
  userId?: string | null,
): Promise<void> {
  const who = userId ? { userId } : { visitor: await visitorKey(request) };
  await takeLimits(admin, limitsFor(action, who), TOO_MANY);
}

/** Koľko neprihlásených z jednej siete môže hlasovať o tom istom hlásení. */
const VOTERS_PER_NETWORK = 5;

/** Nový hlas neprihláseného: jeden človek nesmie nahádzať hlasy pod vymyslenými označeniami. */
export async function limitNewVoter(
  admin: unknown,
  reportId: string,
  request: Request | undefined,
): Promise<void> {
  const key = `vote:${reportId}:${await visitorKey(request)}`;
  await takeLimits(
    admin,
    [{ key, max: VOTERS_PER_NETWORK, seconds: 86_400 }],
    "Z tvojej siete už o tomto hlásení hlasovalo viac ľudí. Prihlás sa a hlasuj za svoj účet.",
  );
}

async function takeLimits(admin: unknown, limits: Limit[], message: string): Promise<void> {
  for (const l of limits) {
    const { data, error } = await (admin as SupabaseClient).rpc("take_rate_limit", {
      _key: l.key,
      _max: l.max,
      _seconds: l.seconds,
    });
    if (error) {
      console.error("rate limit", error.message);
      return;
    }
    if (data === false) throw new Error(message);
  }
}
