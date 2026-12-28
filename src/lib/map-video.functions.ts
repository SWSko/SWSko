import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { videoRangeSchema } from "@/lib/map-video";

export const getMapVideoBounds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(videoRangeSchema.pick({ kind: true, product: true }))
  .handler(async ({ data, context }) => {
    const { requireVideoAdmin, videoHistoryBounds } = await import("@/lib/map-video.server");
    await requireVideoAdmin(context);
    return videoHistoryBounds(data.kind, data.product);
  });
export const getMapVideoChunk = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(videoRangeSchema)
  .handler(async ({ data, context }) => {
    const { requireVideoAdmin, loadVideoChunk } = await import("@/lib/map-video.server");
    await requireVideoAdmin(context);
    return loadVideoChunk(data);
  });
