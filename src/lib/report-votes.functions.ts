import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { VoteCounts } from "./report-votes";

const visitor = z
  .string()
  .min(8)
  .max(64)
  .regex(/^[\w-]+$/);

/** Prihlásený hlasuje za svoj účet (z overeného tokenu), ostatní za prehliadač. */
async function voterKey(visitorId: string): Promise<string> {
  const header = getRequest()?.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (token.split(".").length === 3) {
    const verifier = createClient<Database>(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await verifier.auth.getClaims(token);
    if (!error && data?.claims?.sub) return `u:${data.claims.sub}`;
  }
  return `a:${visitorId}`;
}

/** Hlasy ku všetkým platným hláseniam naraz; null = hlasovanie zatiaľ nie je dostupné. */
export const listReportVotes = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ visitor }).parse(input))
  .handler(async ({ data }): Promise<Record<string, VoteCounts> | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadVotes } = await import("./report-votes.server");
    return loadVotes(supabaseAdmin, await voterKey(data.visitor));
  });

/** Palec hore (1), dole (-1) alebo zrušenie hlasu (0). Môže aj neprihlásený. */
export const voteReport = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        visitor,
        vote: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<VoteCounts> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { saveVote } = await import("./report-votes.server");
    const { enforceRateLimit, limitNewVoter } = await import("./rate-limit.server");
    const voter = await voterKey(data.visitor);
    const request = getRequest();
    const userId = voter.startsWith("u:") ? voter.slice(2) : null;
    await enforceRateLimit(supabaseAdmin, "vote", request, userId);
    return saveVote(supabaseAdmin, data.id, voter, data.vote, async () => {
      if (!userId) await limitNewVoter(supabaseAdmin, data.id, request);
    });
  });
