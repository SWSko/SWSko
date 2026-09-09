import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.object({
  country: z.enum(["SK", "CZ"]),
  from: z.object({ lat: z.number().min(40).max(56), lon: z.number().min(5).max(28) }),
  to: z.object({ lat: z.number().min(40).max(56), lon: z.number().min(5).max(28) }),
  frame: z
    .string()
    .regex(/^(\d{8}\/)?T_[A-Z0-9_]+\d{14}\.hdf$/)
    .optional(),
});

/** Približný vertikálny rez odrazivosťou pozdĺž zvolenej čiary. */
export const getCrossSection = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data }) => {
    const { buildCrossSection } = await import("@/lib/cross-section.server");
    return buildCrossSection(data.country, data.from, data.to, data.frame);
  });
