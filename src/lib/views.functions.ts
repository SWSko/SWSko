import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const viewSchema = z.object({
  type: z.enum(["article", "encyclopedia", "forecast", "page"]),
  id: z.string().trim().min(1).max(200),
});

/** Počítanie zobrazení beží na serveri – klient nemá prístup k funkcii v databáze. */
export const incrementContentView = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => viewSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: views, error } = await supabaseAdmin.rpc("increment_content_view", {
      _type: data.type,
      _id: data.id,
    });
    if (error) throw new Error(error.message);
    return { views: Number(views ?? 0) };
  });
