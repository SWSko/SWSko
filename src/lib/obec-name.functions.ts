import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { okresToSlug } from "@/lib/okres-slug";

/** Názov obce podľa adresy; `loaded` = false, keď sa zoznam obcí nenačítal. */
export const getObecName = createServerFn({ method: "GET" })
  .validator((d: unknown) =>
    z.object({ okres: z.string().max(60), obec: z.string().max(80) }).parse(d),
  )
  .handler(async ({ data }): Promise<{ name: string | null; loaded: boolean }> => {
    const { loadObce } = await import("@/lib/obce.server");
    const list = await loadObce(new URL(getRequest().url).origin);
    const hit = list.find((o) => o.o === data.okres && okresToSlug(o.n) === data.obec);
    return { name: hit?.n ?? null, loaded: list.length > 0 };
  });
